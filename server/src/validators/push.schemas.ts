import { z } from 'zod';

const pushEndpointSchema = z
  .string()
  .url()
  .max(2048)
  .refine((value) => {
    const url = new URL(value);
    return (
      url.protocol === 'https:' &&
      [
        'fcm.googleapis.com',
        'updates.push.services.mozilla.com',
        'web.push.apple.com',
      ].includes(url.hostname)
    );
  }, 'Unsupported push service endpoint.');

export const pushSubscriptionSchema = z.object({
  endpoint: pushEndpointSchema,
  keys: z.object({
    p256dh: z.string().regex(/^[A-Za-z0-9_-]{1,256}$/),
    auth: z.string().regex(/^[A-Za-z0-9_-]{1,128}$/),
  }),
});

export const removePushSubscriptionSchema = z.object({
  endpoint: pushEndpointSchema,
});

export type PushSubscriptionInput = z.infer<typeof pushSubscriptionSchema>;
