import { getDashboardSummary } from '../services/dashboardService.js';

export async function getDashboardHandler(_req, res) {
  const summary = await getDashboardSummary();
  res.json(summary);
}
