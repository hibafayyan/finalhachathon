import crypto from 'crypto';
import type { Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/auth.ts';
import { dbStore } from '../utils/dataStore.ts';

// In-process lock map to prevent concurrent duplicate requests with the same idempotency key
const inFlightPayments = new Set<string>();

export async function getWallet(req: AuthenticatedRequest, res: Response): Promise<void> {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  const overview = await dbStore.getWalletOverview(req.user.userId, req.user.role);
  res.json({
    ...overview,
    currency: 'PKR',
    simulatedDisclaimer:
      'Sahulat Wallet uses simulated PKR credits for demonstration only. No real financial transactions occur.',
  });
}

export async function topUpSimulatedWallet(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    const amount = Number(req.body?.amount);
    if (Number.isNaN(amount) || amount < 100 || amount > 50000) {
      res.status(400).json({
        error: 'Simulated top-up amount must be between PKR 100 and PKR 50,000.',
      });
      return;
    }

    const user = await dbStore.findUserById(req.user.userId);
    if (!user) {
      res.status(404).json({ error: 'User account not found.' });
      return;
    }

    const newBalance = user.walletBalance + Math.round(amount);
    await dbStore.updateUserWalletBalance(user._id, newBalance);

    const txn = await dbStore.createWalletTransaction({
      userId: user._id,
      type: 'credit',
      amount: Math.round(amount),
      balanceAfter: newBalance,
      description: 'Simulated Sahulat Wallet Top-Up (Demo Credit)',
      referenceId: `TOPUP-${crypto.randomUUID().slice(0, 6).toUpperCase()}`,
    });

    res.status(201).json({
      balance: newBalance,
      transaction: txn,
      simulated: true,
    });
  } catch (error) {
    res.status(500).json({
      error: error instanceof Error ? error.message : 'Unable to add simulated wallet funds.',
    });
  }
}

export async function payBookingWithWallet(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  let lockKey = '';
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    const bookingId = typeof req.body?.bookingId === 'string' ? req.body.bookingId.trim() : '';
    const headerKey = req.headers['idempotency-key'];
    const rawKey =
      typeof headerKey === 'string'
        ? headerKey.trim()
        : typeof req.body?.idempotencyKey === 'string'
          ? req.body.idempotencyKey.trim()
          : '';

    if (!bookingId) {
      res.status(400).json({ error: 'bookingId is required.' });
      return;
    }
    if (!rawKey || rawKey.length < 8) {
      res.status(400).json({
        error: 'A valid Idempotency-Key (at least 8 characters) is required to prevent double charging.',
      });
      return;
    }

    lockKey = `${req.user.userId}:${rawKey}`;

    // 1. Check idempotency record first — return original receipt without deducting again
    const existingReceipt = await dbStore.findReceiptByIdempotencyKey(req.user.userId, rawKey);
    if (existingReceipt) {
      const user = await dbStore.findUserById(req.user.userId);
      res.status(200).json({
        receipt: existingReceipt,
        balance: user?.walletBalance ?? 0,
        idempotentReplay: true,
      });
      return;
    }

    if (inFlightPayments.has(lockKey)) {
      res.status(409).json({
        error: 'A payment with this idempotency key is already being processed.',
      });
      return;
    }
    inFlightPayments.add(lockKey);

    const booking = await dbStore.findBookingById(bookingId);
    if (!booking) {
      res.status(404).json({ error: 'Booking not found.' });
      return;
    }

    if (booking.customerId !== req.user.userId) {
      res.status(403).json({ error: 'You can only pay for your own bookings.' });
      return;
    }

    if (booking.status === 'Cancelled') {
      res.status(400).json({ error: 'Cancelled bookings cannot be paid.' });
      return;
    }

    if (booking.status === 'Requested') {
      res.status(400).json({
        error: 'Booking must be accepted by a verified provider before payment.',
      });
      return;
    }

    if (booking.paymentStatus === 'Paid') {
      res.status(409).json({ error: 'This booking has already been paid.' });
      return;
    }

    const customer = await dbStore.findUserById(req.user.userId);
    if (!customer) {
      res.status(404).json({ error: 'Customer account not found.' });
      return;
    }

    const amount = booking.estimatedAmount;
    if (customer.walletBalance < amount) {
      res.status(400).json({
        error: `Insufficient simulated wallet balance. Needed PKR ${amount.toLocaleString()}, available PKR ${customer.walletBalance.toLocaleString()}.`,
      });
      return;
    }

    const updatedCustomerBalance = customer.walletBalance - amount;
    await dbStore.updateUserWalletBalance(customer._id, updatedCustomerBalance);

    const receiptNumber = await dbStore.nextReceiptNumber();
    const receipt = await dbStore.createPaymentReceipt({
      receiptNumber,
      bookingId: booking._id,
      trackingNumber: booking.trackingNumber,
      customerId: customer._id,
      customerName: customer.name,
      providerId: booking.providerId,
      providerName: booking.providerName || 'Assigned Provider',
      category: booking.category,
      amount,
      currency: 'PKR',
      method: 'Sahulat Simulated Wallet',
      idempotencyKey: rawKey,
      status: 'Succeeded',
      simulated: true,
    });

    await dbStore.createWalletTransaction({
      userId: customer._id,
      type: 'debit',
      amount,
      balanceAfter: updatedCustomerBalance,
      description: `Simulated booking payment for ${booking.trackingNumber}`,
      referenceId: receipt.receiptNumber,
      idempotencyKey: rawKey,
    });

    if (booking.providerId) {
      const providerUser = await dbStore.findUserById(booking.providerId);
      if (providerUser) {
        const providerBalance = providerUser.walletBalance + amount;
        await dbStore.updateUserWalletBalance(providerUser._id, providerBalance);
        await dbStore.createWalletTransaction({
          userId: providerUser._id,
          type: 'credit',
          amount,
          balanceAfter: providerBalance,
          description: `Simulated service payout for ${booking.trackingNumber}`,
          referenceId: receipt.receiptNumber,
        });

        await dbStore.createNotification({
          userId: providerUser._id,
          role: 'provider',
          type: 'payment_receipt',
          title: `Payment Received: ${booking.trackingNumber}`,
          message: `Simulated wallet payout of PKR ${amount.toLocaleString()} credited (${receipt.receiptNumber}).`,
          relatedBookingId: booking._id,
          trackingNumber: booking.trackingNumber,
        });
      }
    }

    const updatedBooking = await dbStore.markBookingPaid(booking._id, receipt._id);

    await dbStore.createNotification({
      userId: customer._id,
      role: 'customer',
      type: 'payment_receipt',
      title: `Receipt ${receipt.receiptNumber} Generated`,
      message: `Simulated payment of PKR ${amount.toLocaleString()} succeeded for ${booking.trackingNumber}.`,
      relatedBookingId: booking._id,
      trackingNumber: booking.trackingNumber,
    });

    res.status(201).json({
      receipt,
      booking: updatedBooking,
      balance: updatedCustomerBalance,
      idempotentReplay: false,
    });
  } catch (error) {
    res.status(500).json({
      error: error instanceof Error ? error.message : 'Unable to process simulated payment.',
    });
  } finally {
    if (lockKey) {
      inFlightPayments.delete(lockKey);
    }
  }
}
