import { z } from 'zod';
import { requireAuth } from '../../../../lib/auth';
import {
  changeMaintenance,
  maintenanceStatus,
  sendMaintenanceError,
} from '../../../../lib/maintenance';

const bodySchema = z.object({ status: maintenanceStatus });

export default requireAuth(async (req, res, user) => {
  if (req.method !== 'PATCH') {
    res.setHeader('Allow', 'PATCH');
    return res.status(405).json({ message: 'Method Not Allowed' });
  }
  if (!['FLEET_MANAGER', 'ADMIN'].includes(user.role)) {
    return res.status(403).json({ message: 'Forbidden: Insufficient permissions' });
  }
  const { id } = req.query;
  const parsed = bodySchema.safeParse(req.body);
  if (typeof id !== 'string' || !parsed.success) {
    return res.status(400).json({ message: 'Invalid maintenance log or status' });
  }

  try {
    const log = await changeMaintenance(id, parsed.data.status);
    if (!log) return res.status(404).json({ message: 'Maintenance log not found' });
    return res.status(200).json({ message: 'Maintenance status updated' });
  } catch (error) {
    return sendMaintenanceError(res, error);
  }
});
