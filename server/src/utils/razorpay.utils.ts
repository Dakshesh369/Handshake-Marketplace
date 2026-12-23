
import crypto from "crypto";

export const verifyRazorpaySignature = (
    orderId: string,
    paymentId: string,
    signature: string
): boolean => {
    const secret = process.env.RAZORPAY_KEY_SECRET;

    if (!secret) {
        throw new Error("Razorpay secret key is missing");
    }

    // Generate the message that Razorpay signed
    const body = `${orderId}|${paymentId}`;

    // Generate HMAC SHA-256 signature
    const expectedSignature = crypto
        .createHmac("sha256", secret)
        .update(body)
        .digest("hex");

    // Reject malformed signatures before comparing
    if (!/^[a-f0-9]{64}$/i.test(signature)) {
        return false;
    }

    // Compare signatures safely
    const expectedBuffer = Buffer.from(expectedSignature, "hex");
    const receivedBuffer = Buffer.from(signature, "hex");

    return crypto.timingSafeEqual(
        expectedBuffer,
        receivedBuffer
    );
};
