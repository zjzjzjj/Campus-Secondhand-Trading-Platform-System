import "server-only";
import nodemailer from "nodemailer";
import { APP_NAME } from "@campus/shared";

export async function sendVerificationCode(email: string, code: string) {
  const host = process.env.SMTP_HOST;
  if (!host) {
    console.log(`[mail:dev] ${email} 的验证码是 ${code}（未配置 SMTP，仅演示环境返回）`);
    return { devCode: code as string | null };
  }
  try {
    const transporter = nodemailer.createTransport({
      host,
      port: Number(process.env.SMTP_PORT ?? 1025),
      secure: Number(process.env.SMTP_PORT ?? 1025) === 465,
      auth: process.env.SMTP_USER
        ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS ?? "" }
        : undefined,
    });
    await transporter.sendMail({
      from: process.env.SMTP_FROM ?? `${APP_NAME} <no-reply@campus.local>`,
      to: email,
      subject: `【${APP_NAME}】注册验证码 ${code}`,
      text: `你的验证码是 ${code}，10 分钟内有效。若非本人操作请忽略。`,
      html: `<div style="font-family:sans-serif;padding:24px;background:#f5f2e9;color:#15241d"><h2>${APP_NAME}</h2><p>你的注册验证码是：</p><p style="font-size:32px;letter-spacing:8px;font-weight:700">${code}</p><p>验证码 10 分钟内有效，请勿转发给他人。</p></div>`,
    });
    return { devCode: null };
  } catch (error) {
    console.error("[mail] 发送失败，降级为控制台验证码", error);
    return { devCode: code };
  }
}