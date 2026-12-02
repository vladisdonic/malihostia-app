import * as z from 'zod'

export const landingPathSchema = z.string().max(240).regex(/^\/(region\/[a-z0-9-]+(\/(s-babatkom|s-predskolakmi|so-skolakmi|s-tinedzermi))?|kolekcie\/[a-z0-9-]+)$/)
export const faqSchema = z.array(z.object({ question: z.string().trim().min(5).max(200), answer: z.string().trim().min(10).max(1500) })).min(1).max(5)
export const landingContentSchema = z.object({ path: landingPathSchema, intro: z.string().trim().min(20).max(3000), faq: faqSchema })
export type Faq = z.infer<typeof faqSchema>
export type LandingContent = { intro: string; faq: Faq }
