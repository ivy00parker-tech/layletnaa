import { z } from "zod";
export const dailyRewardsSchema = z.object({
  day: z.string(), streak: z.number().int().min(1), loginReward: z.number().int().min(1).max(7),
  loginClaimed: z.boolean(), answerAvailable: z.boolean(), answerClaimed: z.boolean(), roomDone: z.boolean(), granted: z.number().int().min(0).max(7),
});
export type DailyRewards = z.infer<typeof dailyRewardsSchema>;