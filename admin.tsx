import React, { useState as state } from "react";
import { Orders, day, money, by, form, images, Photo, norm } from "./app";
function Report({ d }) {
  let today = day(Date.now()),
    [from, F] = state(""),
    [to, T] = state(today),
    [group, G] = state("Ngày");
  let all = d.orders.filter(
      (o) => day(o.created_at) >= from && day(o.created_at) <= to,
    ),
    done = all.filter((o) => o.order_status === 3),
    rev = 0,
    period = {},
    sizes = {},
    top = {};
  for (let o of done) {
    let k = day(o.created_at),
      val = o.subtotal - o.discount_amount;
    if (group === "Tháng") k = k.slice(0, 7);
    if (group === "Tuần") {
      let date = new Date(k);
      k = day(+date - ((date.getUTCDay() + 6) % 7) * 86400000);
    }
    rev += val;
    period[k] = (period[k] || 0) + val;
    for (let x of o.items) {
      sizes[x.size_name] = (sizes[x.size_name] || 0) + x.quantity;
      top[x.product_name] = (top[x.product_name] || 0) + x.quantity;
    }
  }
  const pct = (n) => Math.round((n * 100) / (all.length || 1)) + "%",
    bars = (obj, cash = false, ratio = false) =>
      Object.entries(obj)
        .sort((a, b) => (cash ? a[0].localeCompare(b[0]) : b[1] - a[1]))
        .map(([k, n]) => (
          <p key={k}>
            {k} · {cash ? money(n) : n}
            {ratio &&
              " · " +
                Math.round(
                  (100 * n) / Object.values(obj).reduce((a, b) => a + b, 0),
                ) +
                "%"}
            <span
              className="bar"
              style={{
                width: (100 * n) / Math.max(1, ...Object.values(obj)) + "%",
              }}
            />
          </p>
        ));
  return (
    <>
      <h2>Doanh thu</h2>
      <div className="row filters">
        {[
          ["Hôm nay", today],
          ["7 ngày qua", day(Date.now() - 518400000)],
          ["Tháng này", today.slice(0, 8) + "01"],
          ["Tất cả", ""],
        ].map(([k, x]) => (
          <button
            key={k}
            onClick={() => {
              F(x);
              T(today);
            }}
          >
            {k}
          </button>
        ))}
        <input type="date" value={from} onChange={(e) => F(e.target.value)} />
        đến
        <input type="date" value={to} onChange={(e) => T(e.target.value)} />
        <select onChange={(e) => G(e.target.value)}>
          <option>Ngày</option>
          <option>Tuần</option>
          <option>Tháng</option>
        </select>
      </div>
      <div className="grid">
        {[
          ["Doanh thu thuần", money(rev)],
          ["Đơn đã đặt", all.length],
          [
            "Trung bình đơn hoàn thành",
            money(Math.round(rev / (done.length || 1))),
          ],
          [
            "Hoàn thành / Hủy",
            pct(done.length) +
              " / " +
              pct(all.filter((o) => o.order_status === 4).length),
          ],
        ].map(([k, v]) => (
          <div className="panel" key={k}>
            {k}
            <h3>{v}</h3>
          </div>
        ))}
      </div>
      <p>
        Thống kê theo ngày đặt. Doanh thu chỉ tính đơn hoàn thành sau giảm giá,
        chưa gồm phí giao.
      </p>
      {done.length ? (
        <div className="grid">
          <div>
            <h3>Doanh thu theo {group.toLowerCase()}</h3>
            {bars(period, true)}
          </div>
          <div>
            <h3>Sản phẩm bán chạy</h3>
            {bars(top)}
          </div>
          <div>
            <h3>Tỷ trọng size</h3>
            {bars(sizes, false, true)}
          </div>
        </div>
      ) : (
        <p>Chưa có đơn hoàn thành trong kỳ.</p>
      )}
    </>
  );
}
function Stock({ d, act }) {
  let [low, L] = state(false),
    [q, Q] = state("");
  return (
    <>
      <h2>Tồn kho SKU</h2>
      <div className="row filters">
        <input
          placeholder="Tìm SKU hoặc sản phẩm"
          onChange={(e) => Q(norm(e.target.value))}
        />
        <label>
          <input type="checkbox" onChange={(e) => L(e.target.checked)} /> Sắp
          hết hàng
        </label>
      </div>
      {d.product_variants.map((v) => {
        let p = by(d.products, v.product_id),
          warn = v.stock_quantity <= v.low_stock_threshold;
        return (
          (!low || warn) &&
          norm(v.sku_code + " " + p.name).includes(q) && (
            <form
              className="row cart"
              key={v.id + v.updated_at}
              onSubmit={async (e) => {
                if (await act("stock", { ...form(e), id: v.id }))
                  alert("Đã lưu tồn kho");
              }}
            >
              <div className="grow">
                {p.name} · {by(d.colors, v.color_id).name} /{" "}
                {by(d.sizes, v.size_id).name}{" "}
                {warn && <strong>{v.status ? "Sắp hết" : "Hết hàng"}</strong>}
                <br />
                <small>
                  {v.sku_code} ·{" "}
                  {new Date(v.updated_at).toLocaleString("vi-VN")} ·{" "}
                  {v.updated_by ? "ID " + v.updated_by : "Ban đầu"}
                </small>
              </div>
              <label>
                Tồn{" "}
                <input
                  name="stock"
                  type="number"
                  required
                  min="0"
                  defaultValue={v.stock_quantity}
                />
              </label>
              <label>
                Ngưỡng{" "}
                <input
                  name="low"
                  type="number"
                  min="0"
                  required
                  defaultValue={v.low_stock_threshold}
                />
              </label>
              <button className="line">Lưu</button>
            </form>
          )
        );
      })}
    </>
  );
}
function Matrix({ d, act, id }) {
  let cs = [
    ...new Set(
      d.product_variants
        .filter((v) => v.product_id === id)
        .map((v) => v.color_id),
    ),
  ];
  return (
    <div className="panel">
      <h3>Màu sắc và ảnh</h3>
      {cs.map((c) => (
        <div key={c}>
          <hr />
          {by(d.colors, c).name}
          <div className="row thumbs">
            {images(d, id, c).map((x) => (
              <button
                key={x.id}
                title="Đặt ảnh chính"
                onClick={() =>
                  act("image", { id, color: c, imageId: x.id, primary: true })
                }
              >
                <Photo url={x.image_url} />
                {x.is_primary ? "Ảnh chính" : "Đặt chính"}
              </button>
            ))}
          </div>
          <input
            type="file"
            multiple
            accept="image/jpeg,image/png,image/webp"
            onChange={async (e) => {
              let first = !images(d, id, c).length;
              for (let f of Array.from(e.target.files)) {
                if (f.size > 5242880) {
                  alert("Ảnh vượt 5 MB");
                  continue;
                }
                let data = await new Promise((resolve) => {
                  let r = new FileReader();
                  r.onload = () => resolve(r.result);
                  r.readAsDataURL(f);
                });
                await act("image", { id, color: c, data, primary: first });
                first = false;
              }
            }}
          />
        </div>
      ))}
      <hr />
      <form
        className="stack"
        onSubmit={async (e) => {
          let el = e.currentTarget;
          if (await act("variant", { ...form(e), id })) el.reset();
        }}
      >
        <b>Thêm màu · tạo S đến XXL</b>
        <input name="color" required placeholder="Tên màu (ví dụ Đen)" />
        <input name="hex" type="color" />
        <input
          type="number"
          name="stock"
          min="0"
          placeholder="Tồn ban đầu mỗi size"
          required
        />
        <button className="line">Tạo 5 SKU</button>
      </form>
    </div>
  );
}
const common =
    "name:Tên slug:Slug description:Mô_tả display_order:Thứ_tự:number",
  fields = {
    categories: common,
    collections: common,
    products:
      "name:Tên slug:Slug product_code:Mã_mẫu category_id:Danh_mục:categories collection_id:Bộ_sưu_tập:collections material:Chất_liệu description:Mô_tả base_price:Giá_gốc:number sale_price:Giá_sale:number",
    vouchers:
      "code:Mã discount_type:Loại:type discount_value:Mức_giảm:number max_discount_amount:Trần_giảm:number min_order_value:Đơn_tối_thiểu:number start_date:Bắt_đầu:date end_date:Kết_thúc:date usage_limit:Giới_hạn_lượt:number",
  };
function Editor({ d, act, k }) {
  let [id, I] = state(null),
    [search, S] = state(""),
    x = by(d[k], id) || {},
    flag = k === "vouchers" ? "is_active" : "is_visible";
  return (
    <div className="split">
      <div>
        <div className="row">
          <input
            placeholder="Tìm tên, mã"
            onChange={(e) => S(norm(e.target.value))}
          />
          <button className="dark" onClick={() => I(0)}>
            + Thêm mới
          </button>
        </div>
        {d[k]
          .filter((x) =>
            norm((x.name || x.code) + " " + (x.product_code || "")).includes(
              search,
            ),
          )
          .map((r) => (
            <button
              className="row between cart full"
              key={r.id}
              onClick={() => I(r.id)}
            >
              {r.name || r.code}{" "}
              {k === "vouchers" && r.used_count + "/" + r.usage_limit + " lượt"}
              <small>{r[flag] ? "Đang bật" : "Đã ẩn"}　 Sửa ↗</small>
            </button>
          ))}
      </div>
      {id !== null && (
        <div>
          <form
            key={k + id}
            className="panel stack"
            onSubmit={async (e) => {
              let b = form(e),
                r = await act(k, { ...b, id, [flag]: !!b[flag] });
              if (r) {
                I(r.id);
                alert("Đã lưu");
              }
            }}
          >
            <h3>{id ? "Chỉnh sửa" : "Thêm mới"}</h3>
            {fields[k].split(" ").map((a) => {
              let [name, label, type] = a.split(":"),
                opts =
                  type === "type"
                    ? [
                        { id: "%", name: "%" },
                        { id: "VND", name: "VND" },
                      ]
                    : d[type];
              return (
                <label key={name}>
                  {label.replaceAll("_", " ")}
                  {opts ? (
                    <select name={name} defaultValue={x[name]}>
                      {opts.map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.name}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type={type || "text"}
                      name={name}
                      min={type === "number" ? 0 : undefined}
                      defaultValue={
                        x[name] ?? (name === "display_order" ? 0 : "")
                      }
                      required={
                        ![
                          "sale_price",
                          "description",
                          "max_discount_amount",
                        ].includes(name)
                      }
                    />
                  )}
                </label>
              );
            })}
            <label>
              <input
                name={flag}
                type="checkbox"
                defaultChecked={x[flag] ?? true}
              />{" "}
              Bật hiển thị / sử dụng
            </label>
            <button className="dark">Lưu</button>
          </form>
          {!!id && k === "products" && <Matrix {...{ id, d, act }} />}
        </div>
      )}
    </div>
  );
}
export default function Admin(props) {
  let [k, K] = state("orders");
  return (
    <>
      <h2>Quản trị Atino</h2>
      <div className="row filters">
        {Object.entries({
          orders: "Đơn hàng",
          report: "Báo cáo",
          products: "Sản phẩm",
          stock: "Tồn kho",
          categories: "Danh mục",
          collections: "Bộ sưu tập",
          vouchers: "Voucher",
        }).map(([a, t]) => (
          <button
            key={a}
            className={k === a ? "dark" : "line"}
            onClick={() => K(a)}
          >
            {t}
          </button>
        ))}
      </div>
      {k === "orders" ? (
        <Orders {...props} admin />
      ) : k === "stock" ? (
        <Stock {...props} />
      ) : k === "report" ? (
        <Report {...props} />
      ) : (
        <Editor key={k} k={k} {...props} />
      )}
    </>
  );
}
