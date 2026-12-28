import { requireAuth } from '../../../../lib/auth';
import { sendTripError } from '../../../../lib/trips/http';
import { changeTripStatus, tripStatusSchema } from '../../../../lib/trips/service';

export default requireAuth(async (req, res, user) => {
  if (req.method !== 'PATCH') {
    res.setHeader('Allow', 'PATCH');
    return res.status(405).json({ message: 'Method Not Allowed' });
  }
  if (!['DISPATCHER', 'ADMIN'].includes(user.role)) {
    return res.status(403).json({ message: 'Forbidden: Insufficient permissions' });
  }

  const { id } = req.query;
  const parsed = tripStatusSchema.safeParse(req.body);
  if (typeof id !== 'string' || !parsed.success) {
    return res.status(400).json({ message: 'Invalid trip or status' });
  }

  try {
    await changeTripStatus(id, parsed.data.status, user);
    return res.status(200).json({ message: 'Trip status updated' });
  } catch (error) {
    return sendTripError(res, error);
  }
});
