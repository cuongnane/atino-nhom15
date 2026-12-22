import { gateway, routes, paymentUrl, notifyOrder } from "./integrations.mjs";
import { execFile } from "node:child_process";
import express from "express";
import { PGlite } from "@electric-sql/pglite";
import bcrypt from "bcryptjs";
import fs from "node:fs";
import { build } from "esbuild";
import { randomUUID } from "node:crypto";
import { actions } from "./actions.mjs";
process.env.TZ = "Asia/Ho_Chi_Minh";
const port = Number(process.env.PORT || 3015),
  app = express(),
  sessions = new Map();
await build({
  entryPoints: ["app.tsx"],
  bundle: true,
  minify: true,
  outfile: "public/app.js",
  define: { "process.env.NODE_ENV": '"production"' },
});
const db = new PGlite(process.env.TEST ? "memory://" : "./data");
await db.exec("set timezone='Asia/Ho_Chi_Minh'");
const query =
  (d) =>
  async (s, ...a) =>
    (await d.query(s, a)).rows;
const sql = query(db);
if (!(await sql("select to_regclass('users') t"))[0].t)
  await db.transaction(async (d) => {
    const q = query(d);
    await d.exec(fs.readFileSync("schema.sql", "utf8"));
    for (let i = 1; i <= 2; i++) {
      await q(
        "insert into users(role_id,full_name,email,phone,password_hash) values($1,$2,$3,'0901234567',$4)",
        i,
        i == 1 ? "Quản trị" : "Minh Anh",
        i == 1 ? "admin@atino.test" : "khach@atino.test",
        bcrypt.hashSync(i == 1 ? "AtinoAdmin15!" : "AtinoKhach15!", 10),
      );
      await q("insert into carts(user_id) values($1)", i);
    }
    for (let [i, [name, mat, price, sale, col, colors, photos]] of [
      [
        "Áo khoác da lộn Studio",
        "Da lộn tổng hợp",
        899,
        749,
        1,
        [1, 4],
        [0, 4],
      ],
      ["Áo polo dệt nổi Classic", "Cotton piqué", 399, null, 3, [2, 4], [1, 5]],
      ["Sơ mi Oxford Relaxed", "Cotton Oxford", 459, 389, 2, [3, 5], [2, 6]],
      ["Áo thun Essential", "Cotton compact", 269, null, 3, [4, 2], [3, 7]],
      ["Quần âu Straight Fit", "Tuytsi co giãn", 529, null, 2, [6, 4], [8, 10]],
      ["Quần jeans Regular", "Denim", 599, 499, 3, [3, 4], [9, 11]],
    ].entries()) {
      let id = i + 1;
      await q(
        "insert into products(category_id,collection_id,product_code,name,slug,material,description,base_price,sale_price) values($1,$2,$3,$4,$5,$6,$7,$8,$9)",
        id,
        col,
        "AT0" + id,
        name,
        "atino-" + id,
        mat,
        [
          "Phom ngắn, cổ bẻ và khóa kéo kim loại. Dễ phối cùng áo thun trơn.",
          "Bề mặt dệt thoáng, cổ bo mềm và đường vai gọn.",
          "Phom rộng nhẹ, tay dài có thể xắn gọn.",
          "Cổ tròn bo gân, phom suông thoải mái cho mỗi ngày.",
          "Ống đứng, đường ly thẳng và túi chéo hai bên.",
          "Cạp vừa, ống thẳng và năm túi cổ điển.",
        ][i],
        price * 1000,
        sale ? sale * 1000 : null,
      );
      for (let [j, c] of colors.entries()) {
        await q(
          "insert into product_images(product_id,color_id,image_url,is_primary,sort_order) values($1,$2,$3,true,0)",
          id,
          c,
          "@" + photos[j],
        );
        for (let s = 1; s <= 5; s++)
          await q(
            "insert into product_variants(product_id,color_id,size_id,sku_code,stock_quantity) values($1,$2,$3,$4,$5)",
            id,
            c,
            s,
            "AT0" + id + "-" + c + "-" + s,
            [0, 6, 12, 8, 4, 0][s] + j,
          );
      }
    }
  });
app.use((req, res, next) => {
  if (
    !["localhost:" + port, "127.0.0.1:" + port].includes(req.headers.host) ||
    (req.method === "POST" &&
      (!req.is("application/json") ||
        (req.headers.origin &&
          req.headers.origin !== "http://" + req.headers.host)))
  )
    return res.sendStatus(403);
  res.set("X-Content-Type-Options", "nosniff");
  const token = req.headers.cookie?.match(/(?:^|; *)atino=([^;]+)/)?.[1],
    session = sessions.get(token);
  req.uid = session?.expires > Date.now() ? session.uid : 0;
  req.login = (uid) => {
    sessions.delete(token);
    let key = randomUUID();
    if (uid) sessions.set(key, { uid, expires: Date.now() + 86400000 });
    res.cookie("atino", key, {
      httpOnly: true,
      sameSite: "strict",
      maxAge: uid ? 86400000 : 0,
    });
  };
  next();
});
app.use(express.json({ limit: "8mb" }), express.static("public"));
routes(app, db, query);
app.get("/health", (req, res) => res.json({ ok: true }));
app.get("/admin", async (req, res) =>
  req.uid &&
  (await sql("select role_id from users where id=$1", req.uid))[0]?.role_id ===
    1
    ? res.redirect("/#admin")
    : res.sendStatus(req.uid ? 403 : 401),
);
app.all("/api/:op", async (req, res) => {
  try {
    let out = await db.transaction(async (d) => {
      const q = query(d),
        one = async (...a) => (await q(...a))[0],
        u = await one(
          "select id,full_name,email,phone,role_id from users where id=$1 and status",
          req.uid,
        ),
        admin = u?.role_id === 1;
      const check = (ok, msg = "Dữ liệu không hợp lệ", status = 400) => {
        if (!ok) throw Object.assign(new Error(msg), { status });
      };
      const b = req.body || {},
        op = req.params.op;
      if (op === "state") {
        let data = { sandbox: !!gateway, u, cart: [], orders: [] };
        for (let k of [
          "categories",
          "collections",
          "products",
          "sizes",
          "colors",
          "product_variants",
          "product_images",
          "reviews",
        ])
          data[k] = await q(
            "select * from " +
              k +
              (["categories", "collections"].includes(k)
                ? " order by display_order,id"
                : " order by id"),
          );
        if (!admin) {
          for (let k of ["categories", "collections"])
            data[k] = data[k].filter((x) => x.is_visible);
          data.products = data.products.filter(
            (x) =>
              x.is_visible &&
              data.categories.some((c) => c.id === x.category_id) &&
              data.collections.some((c) => c.id === x.collection_id),
          );
        }
        if (u) {
          data.cart = await q(
            "select variant_id,quantity from cart_items join carts on carts.id=cart_id where user_id=$1 order by variant_id",
            u.id,
          );
          data.orders = await q(
            "select o.*,v.code,(select json_agg(i order by i.id) from order_items i where i.order_id=o.id) items,(select json_agg(h order by h.id) from order_status_histories h where h.order_id=o.id) history from orders o left join vouchers v on voucher_id=v.id where user_id=$1 or $2 order by o.id desc",
            u.id,
            admin,
          );
        }
        if (admin)
          data.vouchers = await q(
            "select *,start_date::text,end_date::text from vouchers order by id",
          );
        return data;
      }
      check(req.method === "POST");
      if (op === "logout") {
        req.login(0);
        return {};
      }
      if (["login", "register"].includes(op)) {
        let email = String(b.email).trim().toLowerCase();
        let a = await one("select * from users where email=$1", email);
        if (op === "register") {
          check(!a, "Email đã được sử dụng");
          check(
            /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) &&
              /^\d{10}$/.test(b.phone) &&
              b.name?.trim() &&
              b.password?.length >= 8 &&
              Buffer.byteLength(b.password) <= 72,
            "Kiểm tra email, số điện thoại 10 chữ số và mật khẩu từ 8 ký tự",
          );
          a = await one(
            "insert into users(full_name,email,phone,password_hash,role_id) values($1,$2,$3,$4,2) returning *",
            b.name.trim(),
            email,
            b.phone,
            await bcrypt.hash(b.password, 10),
          );
          await q("insert into carts(user_id) values($1)", a.id);
        } else
          check(
            a?.status && (await bcrypt.compare(b.password, a.password_hash)),
            "Sai email hoặc mật khẩu",
          );
        req.login(a.id);
        return { admin: a.role_id === 1 };
      }
      check(u, "Hãy đăng nhập", 401);
      if (op === "pay") {
        const o = await one(
          "select * from orders where id=$1 and user_id=$2 and payment_status='Chờ thanh toán' and order_status=0",
          b.id,
          u.id,
        );
        check(o && gateway, "Đơn chưa sẵn sàng thanh toán");
        return { url: paymentUrl(o, req.headers.host) };
      }
      check(b.method !== "VNPay Sandbox" || gateway, "Chưa cấu hình VNPay");
      const result = await actions({ b, op, u, admin, q, one, check });
      if (op === "checkout" && b.method === "VNPay Sandbox")
        result.url = paymentUrl(
          await one("select * from orders where order_code=$1", result.code),
          req.headers.host,
        );
      return result;
    });
    if (req.params.op === "checkout")
      notifyOrder(sql, out.code).catch(() =>
        console.warn("Không gửi được email xác nhận"),
      );
    res.set("Cache-Control", "no-store").json(out || {});
  } catch (e) {
    if (!e.status) console.error(e.message);
    res
      .status(e.status || 400)
      .json({
        error: e.status
          ? e.message
          : e.code === "23505"
            ? "Dữ liệu trùng lặp"
            : "Kiểm tra lại thông tin đã nhập",
      });
  }
});
const server = app.listen(port, "127.0.0.1", () => {
  console.log("Atino http://localhost:" + port);
  if (process.env.OPEN_ATINO && !process.env.TEST)
    execFile("explorer.exe", ["http://localhost:" + port]);
});
process.once("SIGINT", async () => {
  await close();
  process.exit();
});
export async function close() {
  server.close();
  await db.close();
}
