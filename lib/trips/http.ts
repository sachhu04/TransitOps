import { Prisma } from '@prisma/client';
import type { NextApiResponse } from 'next';
import { TripError } from './service';

export function sendTripError(res: NextApiResponse, error: unknown) {
  if (error instanceof TripError) {
    return res.status(error.status).json({ message: error.message });
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034') {
    return res.status(409).json({ message: 'The assignment changed. Refresh and try again.' });
  }
  console.error('Trip request failed:', error);
  return res.status(500).json({ message: 'Could not process the trip request' });
}
