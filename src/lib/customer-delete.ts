import "server-only";
import { db } from "./db";
import { deleteAvatar } from "./uploads";
import { UserError } from "./stock";
import type { OrderStatus } from "@/generated/prisma/client";

const FINISHED: OrderStatus[] = ["DELIVERED", "CANCELLED", "RETURNED"];

/**
 * কাস্টমারের অ্যাকাউন্ট ও ব্যক্তিগত তথ্য মুছে ফেলা (Google Play-এর নিয়ম অনুযায়ী অ্যাপে এই সুযোগ থাকতেই হয়)।
 * - মুছে যায়: নাম, ঠিকানা, পাসওয়ার্ড, ছবি, পয়েন্ট, গিফট, লগইন, অসম্পূর্ণ চেকআউট, OTP
 * - থাকে: শেষ হওয়া অর্ডারের নম্বর, পণ্য, টাকা, জেলা ও মোবাইল নম্বর — হিসাব ও ফেক অর্ডার ঠেকানোর জন্য
 * নিয়ম বদলালে /account/delete পেজ আর প্রাইভেসি পলিসির লেখাও বদলাতে হবে।
 */
export async function deleteCustomerData(customerId: string) {
  const avatar = await db.$transaction(async (tx) => {
    const c = await tx.customer.findUnique({ where: { id: customerId }, select: { phone: true, avatar: true } });
    if (!c) return null;
    const running = await tx.order.count({ where: { OR: [{ customerId }, { phone: c.phone }], status: { notIn: FINISHED } } });
    if (running) throw new UserError("আপনার একটা অর্ডার এখনো চলছে। ডেলিভারি বা ক্যান্সেল হওয়ার পর অ্যাকাউন্ট মুছতে পারবেন।");
    await tx.order.updateMany({
      where: { OR: [{ customerId }, { phone: c.phone }] },
      data: { customerName: "মুছে ফেলা অ্যাকাউন্ট", address: "-", notes: null, ip: null, userAgent: null },
    });
    await tx.abandonedCheckout.deleteMany({ where: { phone: c.phone } });
    await tx.otpCode.deleteMany({ where: { phone: c.phone } });
    await tx.fraudCheck.deleteMany({ where: { phone: c.phone } });
    await tx.customer.delete({ where: { id: customerId } }); // পয়েন্ট, গিফট ও সেশন সাথে মুছে যায় (cascade)
    return c.avatar;
  });
  await deleteAvatar(avatar);
}
