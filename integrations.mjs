import { VNPay } from "vnpay";
import nodemailer from "nodemailer";
const env = process.env;
export const gateway =
  env.VNP_TMN_CODE && env.VNP_HASH_SECRET
    ? new VNPay({
        tmnCode: env.VNP_TMN_CODE,
        secureSecret: env.VNP_HASH_SECRET,
        vnpayHost: "https://sandbox.vnpayment.vn",
        testMode: true,
        hashAlgorithm: "SHA512",
        enableLog: false,
      })
    : null;
export function paymentUrl(order, host) {
  return gateway.buildPaymentUrl({
    vnp_Amount: order.total_amount,
    vnp_IpAddr: "127.0.0.1",
    vnp_ReturnUrl: "http://" + host + "/return",
    vnp_TxnRef: order.order_code,
    vnp_OrderInfo: "Atino " + order.order_code,
  });
}
export async function notifyOrder(sql, code) {
  if (env.TEST || !env.SMTP_URL || !env.MAIL_FROM) return;
  const [o] = await sql(
    "select email,total_amount,payment_method from orders join users on users.id=orders.user_id where order_code=$1",
    code,
  );
  await nodemailer
    .createTransport(env.SMTP_URL)
    .sendMail({
      from: env.MAIL_FROM,
      to: { address: o.email, name: "Khách Atino" },
      subject: "Atino đã nhận đơn " + code,
      text:
        "Đơn " +
        code +
        " đang chờ xác nhận. Tổng cộng " +
        o.total_amount.toLocaleString("vi-VN") +
        " đồng. Phương thức " +
        o.payment_method +
        ". Đây là đơn hàng thử nghiệm.",
    });
}
export function routes(app, db, query) {
  app.get("/return", async (req, res) => {
    try {
      if (!gateway) return res.sendStatus(404);
      const result = gateway.verifyReturnUrl(req.query);
      if (!result.isVerified || req.query.vnp_TmnCode !== env.VNP_TMN_CODE)
        return res.status(400).send("Chữ ký không hợp lệ");
      const ok = result.isSuccess && req.query.vnp_TransactionStatus === "00";
      await db.transaction(async (d) => {
        let q = query(d),
          [o] = await q(
            "select * from orders where order_code=$1 and payment_method='VNPay Sandbox' for update",
            req.query.vnp_TxnRef,
          );
        if (!o || Number(req.query.vnp_Amount) !== o.total_amount * 100)
          throw Error();
        if (
          !ok ||
          o.order_status !== 0 ||
          o.payment_status !== "Chờ thanh toán"
        )
          return;
        await q(
          "update payments set status='Đã trả Sandbox',vnp_transaction_no=$1,paid_at=now() where order_id=$2",
          req.query.vnp_TransactionNo,
          o.id,
        );
        await q(
          "update orders set payment_status='Đã trả Sandbox' where id=$1",
          o.id,
        );
      });
      res.redirect("/#orders");
    } catch {
      res.status(400).send("Không thể đối soát giao dịch");
    }
  });
}
