import fs from "node:fs";
import { randomUUID } from "node:crypto";
export async function actions({ b, op, u, admin, q, one, check }) {
  const uid = u.id,
    cart = (await one("select id from carts where user_id=$1", uid)).id;
  if (op === "cart") {
    if (b.clear) return q("delete from cart_items where cart_id=$1", cart);
    let n = Number(b.quantity);
    check(Number.isInteger(n) && n >= 0);
    if (!n)
      return q(
        "delete from cart_items where cart_id=$1 and variant_id=$2",
        cart,
        b.id,
      );
    let v = await one(
      "select stock_quantity from product_variants v join products p on p.id=v.product_id join categories c on c.id=p.category_id join collections l on l.id=p.collection_id where v.id=$1 and p.is_visible and c.is_visible and l.is_visible",
      b.id,
    );
    check(v && n <= v.stock_quantity, "Không đủ hàng hoặc sản phẩm đã ẩn");
    await q("update carts set updated_at=now() where id=$1", cart);
    return q(
      "insert into cart_items(cart_id,variant_id,quantity) values($1,$2,$3) on conflict(cart_id,variant_id) do update set quantity=excluded.quantity",
      cart,
      b.id,
      n,
    );
  }
  if (["quote", "checkout"].includes(op)) {
    const items = await q(
      "select v.*,i.quantity,p.name,coalesce(p.sale_price,p.base_price) price,c.name color,s.name size,p.is_visible and a.is_visible and l.is_visible visible from cart_items i join product_variants v on v.id=i.variant_id join products p on v.product_id=p.id join colors c on c.id=v.color_id join sizes s on s.id=v.size_id join categories a on a.id=p.category_id join collections l on l.id=p.collection_id where i.cart_id=$1 order by v.id for update of v",
      cart,
    );
    check(
      items.length &&
        items.every((x) => x.visible && x.quantity <= x.stock_quantity),
      "Giỏ trống, sản phẩm đã ẩn hoặc không đủ tồn kho",
    );
    let subtotal = items.reduce((s, i) => s + i.price * i.quantity, 0),
      ship = subtotal >= 500000 ? 0 : 30000,
      discount = 0,
      v;
    if (b.code?.trim()) {
      v = await one(
        "select * from vouchers where code=$1 and is_active and current_date between start_date and end_date and used_count<usage_limit and min_order_value<=$2 for update",
        b.code.trim().toUpperCase(),
        subtotal,
      );
      check(v, "Mã không hợp lệ, hết lượt hoặc chưa đủ giá trị đơn");
      discount = Math.min(
        subtotal,
        v.discount_type === "%"
          ? Math.min(
              v.max_discount_amount || subtotal,
              Math.floor((subtotal * v.discount_value) / 100),
            )
          : v.discount_value,
      );
    }
    const total = subtotal + ship - discount,
      quote = {
        subtotal,
        ship,
        discount,
        total,
        signature: JSON.stringify([
          items.map((i) => [i.id, i.quantity, i.price]),
          total,
        ]),
      };
    if (op === "quote") return quote;
    check(
      b.signature === quote.signature,
      "Giỏ hoặc giá vừa thay đổi. Hãy kiểm tra lại.",
    );
    check(
      b.name?.trim() &&
        /^\d{10}$/.test(b.phone) &&
        b.address?.trim() &&
        ["COD", "VNPay Demo", "VNPay Sandbox"].includes(b.method),
      "Kiểm tra người nhận, địa chỉ và số điện thoại 10 chữ số",
    );
    let code = "AT" + randomUUID().slice(0, 8).toUpperCase(),
      status =
        b.method === "VNPay Sandbox"
          ? "Chờ thanh toán"
          : b.method === "COD"
            ? "Chưa thu"
            : "Đã trả mô phỏng";
    let o = await one(
      "insert into orders(order_code,user_id,voucher_id,receiver_name,receiver_phone,shipping_address,subtotal,discount_amount,shipping_fee,total_amount,payment_method,payment_status) values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) returning id",
      code,
      uid,
      v?.id ?? null,
      b.name,
      b.phone,
      b.address,
      subtotal,
      discount,
      ship,
      total,
      b.method,
      status,
    );
    for (let x of items) {
      await q(
        "update product_variants set stock_quantity=stock_quantity-$1,updated_by=$2,updated_at=now() where id=$3",
        x.quantity,
        uid,
        x.id,
      );
      await q(
        "insert into order_items(order_id,variant_id,product_name,color_name,size_name,unit_price,quantity) values($1,$2,$3,$4,$5,$6,$7)",
        o.id,
        x.id,
        x.name,
        x.color,
        x.size,
        x.price,
        x.quantity,
      );
    }
    if (v)
      await q("update vouchers set used_count=used_count+1 where id=$1", v.id);
    await q(
      "insert into payments(order_id,method,amount,status,vnp_txn_ref,paid_at) values($1,$2,$3,$4,$5,$6)",
      o.id,
      b.method,
      total,
      status,
      code,
      b.method === "VNPay Demo" ? new Date() : null,
    );
    await q(
      "insert into order_status_histories(order_id,to_status,changed_by) values($1,0,$2)",
      o.id,
      uid,
    );
    await q("delete from cart_items where cart_id=$1", cart);
    return { code };
  }
  if (op === "status") {
    let o = await one("select * from orders where id=$1 for update", b.id),
      n = b.next;
    check(
      o && (admin || (o.user_id === uid && o.order_status === 0 && n === 4)),
      "Không được phép",
      403,
    );
    check(
      n === 4 || o.payment_status !== "Chờ thanh toán",
      "Đơn đang chờ VNPay",
    );
    check(
      o.order_status < 3 && (n === 4 || n === o.order_status + 1),
      "Trạng thái không hợp lệ",
    );
    if (n === 4) {
      check(b.reason?.trim(), "Vui lòng ghi lý do hủy");
      await q(
        "update product_variants v set stock_quantity=stock_quantity+i.quantity,updated_by=$2,updated_at=now() from order_items i where i.order_id=$1 and v.id=i.variant_id",
        o.id,
        uid,
      );
      if (o.voucher_id)
        await q(
          "update vouchers set used_count=used_count-1 where id=$1",
          o.voucher_id,
        );
    }
    let ps =
      n === 4
        ? "Đã hủy"
        : n === 3 && o.payment_method === "COD"
          ? "Đã thu"
          : o.payment_status;
    await q(
      "update orders set order_status=$1,cancel_reason=$2,payment_status=$3 where id=$4",
      n,
      b.reason || null,
      ps,
      o.id,
    );
    await q(
      "update payments set status=$1,paid_at=case when $2 and paid_at is null then now() else paid_at end where order_id=$3",
      ps,
      n === 3,
      o.id,
    );
    return q(
      "insert into order_status_histories(order_id,from_status,to_status,note,changed_by) values($1,$2,$3,$4,$5)",
      o.id,
      o.order_status,
      n,
      b.reason || null,
      uid,
    );
  }
  if (op === "review") {
    let x = await one(
      "select i.*,v.product_id from order_items i join orders o on o.id=i.order_id join product_variants v on v.id=i.variant_id where i.id=$1 and o.user_id=$2 and o.order_status=3",
      b.id,
      uid,
    );
    check(
      x && b.comment?.trim() && b.comment.length <= 500,
      "Chỉ đánh giá đơn đã hoàn thành, tối đa 500 ký tự",
    );
    check(
      !(await one(
        "select r.id from reviews r join order_items i on i.id=r.order_item_id where r.product_id=$1 and i.order_id=$2",
        x.product_id,
        x.order_id,
      )),
      "Đã đánh giá sản phẩm trong đơn này",
    );
    await q(
      "insert into reviews(user_id,product_id,order_item_id,rating,comment,purchased_color,purchased_size) values($1,$2,$3,$4,$5,$6,$7)",
      uid,
      x.product_id,
      x.id,
      b.rating,
      b.comment,
      x.color_name,
      x.size_name,
    );
    return q(
      "update products set avg_rating=(select avg(rating) from reviews where product_id=$1),review_count=(select count(*) from reviews where product_id=$1) where id=$1",
      x.product_id,
    );
  }
  check(admin, "Chỉ dành cho quản trị viên", 403);
  if (op === "stock")
    return q(
      "update product_variants set stock_quantity=$1,low_stock_threshold=$2,updated_by=$3,updated_at=now() where id=$4",
      b.stock,
      b.low,
      uid,
      b.id,
    );
  if (op === "variant") {
    let c = await one(
      "insert into colors(name,hex_code) values($1,$2) on conflict(name) do update set name=excluded.name returning id",
      b.color.trim(),
      b.hex,
    );
    for (let s = 1; s <= 5; s++)
      await q(
        "insert into product_variants(product_id,color_id,size_id,sku_code,stock_quantity,updated_by) values($1,$2,$3,$4,$5,$6)",
        b.id,
        c.id,
        s,
        "AT0" + b.id + "-" + c.id + "-" + s,
        b.stock,
        uid,
      );
    return {};
  }
  if (op === "image") {
    if (b.primary)
      await q(
        "update product_images set is_primary=false where product_id=$1 and color_id=$2",
        b.id,
        b.color,
      );
    if (b.imageId)
      return q(
        "update product_images set is_primary=true where id=$1 and product_id=$2 and color_id=$3",
        b.imageId,
        b.id,
        b.color,
      );
    let m = b.data.match(/^data:image\/(jpeg|png|webp);base64,(.+)$/);
    check(m);
    let buf = Buffer.from(m[2], "base64"),
      path = "/" + randomUUID() + "." + m[1];
    check(buf.length <= 5242880, "Tối đa 5 MB mỗi ảnh");
    fs.writeFileSync("public" + path, buf);
    return q(
      "insert into product_images(product_id,color_id,image_url,is_primary,sort_order) values($1,$2,$3,$4,1)",
      b.id,
      b.color,
      path,
      !!b.primary,
    );
  }
  const common = "name slug description display_order is_visible";
  let cols = new Map(
    Object.entries({
      categories: common,
      collections: common,
      products:
        "name slug description category_id collection_id material product_code base_price sale_price is_visible",
      vouchers:
        "code discount_type discount_value max_discount_amount min_order_value start_date end_date usage_limit is_active",
    }),
  )
    .get(op)
    ?.split(" ");
  check(cols);
  if (op === "vouchers") {
    b.code = b.code.trim().toUpperCase();
    check(
      b.code &&
        ["%", "VND"].includes(b.discount_type) &&
        (b.discount_type !== "%" || +b.discount_value <= 100) &&
        b.min_order_value >= 0 &&
        b.max_discount_amount >= 0 &&
        b.usage_limit > 0,
      "Kiểm tra giá trị voucher",
    );
  } else check(b.name?.trim() && b.slug?.trim(), "Thiếu tên hoặc slug");
  let args = cols.map((k) => (b[k] === "" ? null : b[k])),
    params = cols.map((_, i) => "$" + (i + 1));
  return b.id
    ? one(
        "update " +
          op +
          " set " +
          cols.map((k, i) => k + "=" + params[i]).join(",") +
          " where id=$" +
          (cols.length + 1) +
          " returning id",
        ...args,
        b.id,
      )
    : one(
        "insert into " +
          op +
          "(" +
          cols.join(",") +
          ") values(" +
          params.join(",") +
          ") returning id",
        ...args,
      );
}
