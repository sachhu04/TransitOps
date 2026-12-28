import { prisma } from '../../../lib/prisma';
import { requireAuth } from '../../../lib/auth';
import {
  createMaintenance,
  maintenanceInput,
  sendMaintenanceError,
} from '../../../lib/maintenance';

export default requireAuth(async (req, res, user) => {
  try {
    if (req.method === 'GET') {
      const logs = await prisma.maintenanceLog.findMany({
        include: { vehicle: true },
        orderBy: { createdAt: 'desc' },
      });
      return res.status(200).json(logs);
    }
    if (req.method === 'POST') {
      if (!['FLEET_MANAGER', 'ADMIN'].includes(user.role)) {
        return res.status(403).json({ message: 'Forbidden: Insufficient permissions' });
      }
      const parsed = maintenanceInput.safeParse(req.body);
      if (!parsed.success) return res.status(400).json({ message: parsed.error.issues[0].message });
      return res.status(201).json(await createMaintenance(parsed.data));
    }
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ message: 'Method Not Allowed' });
  } catch (error) {
    return sendMaintenanceError(res, error);
  }
});
