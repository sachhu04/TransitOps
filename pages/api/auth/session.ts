import { requireAuth } from '../../../lib/auth';

export default requireAuth((req, res, user) => {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ message: 'Method Not Allowed' });
  }
  return res.status(200).json(user);
});
