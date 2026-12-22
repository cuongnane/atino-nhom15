import assert from "node:assert/strict";
process.env.TEST = "1";
process.env.VNP_TMN_CODE = "TEST0001";
process.env.VNP_HASH_SECRET = "local-test-only";
process.env.PORT = "3115";
const { close } = await import("./server.mjs");
function client() {
  let cookie = "";
  return async (op = "state", body, status = 200) => {
    let r = await fetch("http://127.0.0.1:3115/api/" + op, {
      headers: { cookie, "Content-Type": "application/json" },
      method: body ? "POST" : "GET",
      body: JSON.stringify(body),
    });
    if (r.headers.has("set-cookie"))
      cookie = r.headers.get("set-cookie").split(";")[0];
    let data = await r.json();
    assert.equal(r.status, status, op + ": " + (data.error || r.status));
    return data;
  };
}
try {
  let a = client(),
    c = client(),
    g = client();
  assert.equal((await g()).product_variants.length, 60);
  await g("stock", {}, 401);
  await a("login", { email: "admin@atino.test", password: "AtinoAdmin15!" });
  await c("register", {
    name: "Test",
    phone: "0900000000",
    email: "test@test.vn",
    password: "test1234",
  });
  await c("stock", {}, 403);
  await c("cart", { id: 5, quantity: 1 }, 400);
  let b = {
    code: "ATINO10",
    method: "COD",
    name: "Test",
    phone: "0900000000",
    address: "Hà Nội",
  };
  await c("cart", { id: 1, quantity: 2 });
  await c("quote", { code: "SAI" }, 400);
  let quote = await c("quote", b);
  assert.equal(quote.total, 1398000);
  await c("checkout", { ...b, ...quote });
  assert.equal((await a()).vouchers[0].used_count, 1);
  await c("status", { id: 1, next: 4, reason: "Đổi size" });
  assert.equal((await a()).vouchers[0].used_count, 0);
  assert.equal((await c()).product_variants[0].stock_quantity, 6);
  await c("cart", { id: 1, quantity: 2 });
  await c("checkout", { ...b, ...quote });
  await a("status", { id: 2, next: 2 }, 400);
  await a("status", { id: 2, next: 1 });
  await c("status", { id: 2, next: 4, reason: "test" }, 403);
  await a("status", { id: 2, next: 2 });
  await a("status", { id: 2, next: 3 });
  await c("review", { id: 2, rating: 5, comment: "Tốt" });
  await c("review", { id: 2, rating: 4, comment: "Lặp" }, 400);
  assert.equal((await c()).products[0].avg_rating, 5);
  await a("stock", { id: 1, low: 2, stock: 1 });
  await a("categories", {
    name: "Test",
    slug: "test",
    description: "",
    display_order: 1,
    is_visible: true,
  });
  await c("cart", { id: 1, quantity: 1 });
  await a("cart", { id: 1, quantity: 1 });
  let q = await c("quote", b);
  let result = await Promise.allSettled([
    c("checkout", { ...b, ...q }),
    a("checkout", { ...b, ...q }),
  ]);
  assert.equal(result.filter((x) => x.status === "fulfilled").length, 1);
  assert.equal((await a()).product_variants[0].stock_quantity, 0);
  await c("cart", { clear: true });
  await c("cart", { id: 2, quantity: 1 });
  let info = await c("quote", b);
  let pay = await c("checkout", { ...b, ...info, method: "VNPay Sandbox" });
  assert.ok(pay.url.startsWith("https://sandbox.vnpayment.vn/"));
  let order = (await c()).orders[0];
  await a("status", { id: order.id, next: 1 }, 400);
  await c("status", { id: order.id, next: 4, reason: "Thử Sandbox" });
  await c("logout", {});
  assert.equal((await c()).orders.length, 0);
  console.log(
    "PASS: authentication, roles, stock, voucher, checkout, cancellation, order flow, review, concurrent checkout, logout",
  );
} finally {
  await close();
}
