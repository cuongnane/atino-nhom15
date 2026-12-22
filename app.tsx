import React, { useState as state, useEffect as effect } from "react";
import { createRoot } from "react-dom/client";
import Admin from "./admin";
export const money = (n) => Number(n).toLocaleString("vi-VN") + " ₫",
  statuses = [
    "Chờ xác nhận",
    "Đang chuẩn bị hàng",
    "Đang giao hàng",
    "Hoàn thành",
    "Đã hủy",
  ],
  by = (list, id) => list.find((x) => x.id == id),
  price = (p) => p.sale_price || p.base_price,
  form = (e) => {
    e.preventDefault();
    return Object.fromEntries(new FormData(e.currentTarget));
  },
  norm = (s) =>
    s
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replaceAll("đ", "d"),
  day = (d) => new Date(+new Date(d) + 25200000).toISOString().slice(0, 10);
export const go = (s) => (location.hash = s);
export function Photo({ url = "", name = "Ảnh sản phẩm" }) {
  if (!url) return <div className="photo empty">ATINO</div>;
  if (!url.startsWith("@"))
    return <img className="photo" src={url} alt={name} />;
  let i = +url.slice(1);
  return (
    <div
      className="photo"
      role="img"
      aria-label={name}
      style={{
        backgroundImage: "url(/" + (i < 4 ? "look" : "items") + ".png)",
        backgroundSize: "407% auto",
        backgroundPosition:
          (i % 4) * 33.1 +
          0.35 +
          "% " +
          (i < 4 ? "86.7%" : i >= 8 ? "88%" : "0%"),
      }}
    />
  );
}
export const images = (d, id, c) =>
  d.product_images
    .filter((x) => x.product_id == id && x.color_id == c)
    .sort((a, b) => +b.is_primary - +a.is_primary);
function Item({ d, p, detail = false, act }) {
  const vs = d.product_variants.filter((v) => v.product_id === p.id),
    cs = [...new Set(vs.map((v) => v.color_id))],
    [c, C] = state(
      detail && cs.includes(+location.hash.split("/")[2])
        ? +location.hash.split("/")[2]
        : cs[0],
    ),
    [s, S] = state(2),
    [n, N] = state(1),
    [i, I] = state(0),
    [star, F] = state(""),
    v = vs.find((x) => x.color_id === c && x.size_id === s),
    pics = images(d, p.id, c),
    qty = d.cart.find((x) => x.variant_id === v?.id)?.quantity || 0;
  const colors = (
      <div className="row swatches">
        {cs.map((id) => (
          <button
            key={id}
            aria-label={by(d.colors, id).name}
            title={by(d.colors, id).name}
            className={id === c ? "chosen" : ""}
            style={{ background: by(d.colors, id).hex_code }}
            onClick={() => {
              C(id);
              I(0);
              N(1);
            }}
          />
        ))}
      </div>
    ),
    cost = (
      <div className="cost">
        {money(price(p))} {p.sale_price && <del>{money(p.base_price)}</del>}{" "}
        {!!p.review_count && (
          <small>
            {" "}
            ★ {p.avg_rating.toFixed(1)} ({p.review_count})
          </small>
        )}
      </div>
    );
  if (!detail)
    return (
      <article>
        <a href={"#item/" + p.id + "/" + (c || "")}>
          <Photo url={pics[0]?.image_url} name={p.name} />
          {p.sale_price && (
            <em>−{Math.round(100 - (100 * price(p)) / p.base_price)}%</em>
          )}
          <h3>{p.name}</h3>
          {cost}
        </a>
        {colors}
      </article>
    );
  return (
    <div className="split">
      <div>
        <Photo url={pics[i]?.image_url} />
        <div className="row thumbs">
          {pics.map((x, j) => (
            <button key={j} onClick={() => I(j)}>
              <Photo url={x.image_url} />
            </button>
          ))}
        </div>
      </div>
      <section>
        <a href="#shop">← Tất cả sản phẩm</a>
        <p className="eyebrow">
          {p.product_code}　/　{by(d.collections, p.collection_id)?.name}
        </p>
        <h1>{p.name}</h1>
        {cost}
        <p>
          {p.description} Chất liệu {p.material}.
        </p>
        <hr />
        Màu · {by(d.colors, c)?.name}
        {colors}
        <details>
          <summary>Bảng chọn size theo chiều cao và cân nặng</summary>
          {[
            "S · 155–162 cm · 45–52 kg",
            "M · 163–169 cm · 53–60 kg",
            "L · 170–175 cm · 61–68 kg",
            "XL · 176–180 cm · 69–76 kg",
            "XXL · 181–188 cm · 77–85 kg",
          ].map((t) => (
            <p key={t}>{t}</p>
          ))}
          <small>Thông số tham khảo</small>
        </details>
        <div className="row">
          {d.sizes.map((x) => (
            <button
              key={x.id}
              className={s === x.id ? "dark" : "line"}
              onClick={() => {
                S(x.id);
                N(1);
              }}
            >
              {x.name}
            </button>
          ))}
        </div>
        <p>
          {v?.stock_quantity
            ? "Còn " + v.stock_quantity + " sản phẩm"
            : "Hết hàng"}{" "}
          {qty > 0 && " · Trong giỏ " + qty}
        </p>
        <div className="row">
          <button className="line" onClick={() => N(Math.max(1, n - 1))}>
            −
          </button>
          {n}
          <button
            className="line"
            disabled={n + qty >= v?.stock_quantity}
            onClick={() => N(n + 1)}
          >
            +
          </button>
          <button
            className="dark grow"
            disabled={!v || n + qty > v.stock_quantity}
            onClick={async () => {
              if (!d.u) {
                sessionStorage.from = location.hash;
                go("login");
              } else if (await act("cart", { id: v.id, quantity: n + qty }))
                go("cart");
            }}
          >
            Thêm vào giỏ
          </button>
        </div>
        <hr />
        <div className="row">
          <h3>Đánh giá ({p.review_count})</h3>
          <select onChange={(e) => F(e.target.value)}>
            <option value="">Tất cả</option>
            {[5, 4, 3, 2, 1].map((x) => (
              <option key={x} value={x}>
                {x} ★
              </option>
            ))}
          </select>
        </div>
        {d.reviews
          .filter((r) => r.product_id === p.id && (!star || r.rating == star))
          .map((r) => (
            <p key={r.id}>
              {"★".repeat(r.rating)} · {r.purchased_color} / {r.purchased_size}
              <br />
              {r.comment}
            </p>
          ))}
      </section>
    </div>
  );
}
function Shop({ d, page, arg, act }) {
  let home = page === "home",
    [f, set] = state({
      category: page === "cat" ? arg : "",
      collection: page === "collection" ? arg : "",
      page: 1,
    });
  function field(k) {
    return {
      value: f[k] || "",
      onChange: (e) => set({ ...f, page: 1, [k]: e.target.value }),
    };
  }
  let list = d.products.filter(
    (p) =>
      (!f.category || p.category_id == f.category) &&
      (!f.collection || p.collection_id == f.collection) &&
      norm(p.name + " " + p.product_code).includes(norm(f.q || "")) &&
      price(p) >= +(f.min || 0) &&
      price(p) <= +(f.max || 1e12) &&
      d.product_variants.some(
        (v) =>
          v.product_id === p.id &&
          (!f.color || v.color_id == f.color) &&
          (!f.size || v.size_id == f.size) &&
          (!f.stock || v.status),
      ),
  );
  if (f.sort) list.sort((a, b) => (price(a) - price(b)) * +f.sort);
  return (
    <>
      {home && (
        <div className="hero">
          <div>
            <div className="eyebrow">ATINO　 /　 THU ĐÔNG 2026</div>
            <h1>Chạm thu</h1>
            <p>Phom dáng tối giản. Sắc màu trầm ấm.</p>
            <a className="white" href="#collection/1">
              Khám phá bộ sưu tập　 ↗
            </a>
          </div>
        </div>
      )}
      <main>
        <div className="row between">
          <h2>{home ? "Sản phẩm nổi bật" : "Cửa hàng"}</h2>
          {home ? (
            <a className="under" href="#shop">
              Xem tất cả　↗
            </a>
          ) : (
            <button onClick={() => set({ page: 1 })}>Xóa bộ lọc ×</button>
          )}
        </div>
        {!home && (
          <div className="row filters">
            <input
              placeholder="Tìm tên hoặc mã sản phẩm"
              autoFocus
              {...field("q")}
            />
            {[
              ["category", "Danh mục", d.categories],
              ["collection", "Bộ sưu tập", d.collections],
              ["color", "Màu", d.colors],
              ["size", "Size", d.sizes],
            ].map(([k, label, l]) => (
              <select key={k} {...field(k)}>
                <option value="">{label}</option>
                {l.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name}
                  </option>
                ))}
              </select>
            ))}
            <input type="number" placeholder="Giá từ" {...field("min")} />
            <input type="number" placeholder="Đến" {...field("max")} />
            <select {...field("sort")}>
              <option value="">Sắp xếp</option>
              <option value="1">Giá tăng</option>
              <option value="-1">Giá giảm</option>
            </select>
            <label>
              <input
                type="checkbox"
                checked={!!f.stock}
                onChange={(e) =>
                  set({ ...f, page: 1, stock: e.target.checked })
                }
              />{" "}
              Còn hàng
            </label>
          </div>
        )}
        <div className="grid">
          {list.slice((f.page - 1) * 4, 4 * f.page).map((p) => (
            <Item key={p.id} {...{ p, d, act }} />
          ))}
        </div>
        {!list.length && <p>Không tìm thấy sản phẩm phù hợp.</p>}
        {!home && list.length > 4 && (
          <div className="row pages">
            {Array.from({ length: Math.ceil(list.length / 4) }, (_, i) => (
              <button
                className={f.page === i + 1 ? "dark" : "line"}
                key={i}
                onClick={() => {
                  set({ ...f, page: i + 1 });
                  scrollTo(0, 0);
                }}
              >
                {i + 1}
              </button>
            ))}
          </div>
        )}
      </main>
    </>
  );
}
function Login({ act }) {
  const [reg, R] = state(false);
  return (
    <form
      className="panel stack login"
      onSubmit={async (e) => {
        let r = await act(reg ? "register" : "login", form(e));
        if (r) {
          go(r.admin ? "admin" : sessionStorage.from || "home");
          delete sessionStorage.from;
        }
      }}
    >
      <h2>{reg ? "Tạo tài khoản" : "Đăng nhập"}</h2>
      {reg && (
        <>
          <input name="name" required placeholder="Họ và tên" />
          <input
            name="phone"
            required
            pattern="[0-9]{10}"
            placeholder="Điện thoại 10 số"
          />
        </>
      )}
      <input required type="email" placeholder="Email" name="email" />
      <input
        required
        minLength={8}
        type="password"
        name="password"
        placeholder="Mật khẩu từ 8 ký tự"
      />
      <button className="dark">{reg ? "Đăng ký" : "Đăng nhập"}</button>
      <button type="button" onClick={() => R(!reg)}>
        {reg ? "Đã có tài khoản? Đăng nhập" : "Chưa có tài khoản? Đăng ký"}
      </button>
    </form>
  );
}
function Cart({ d, act }) {
  let [code, C] = state(""),
    [quote, Q] = state(null),
    [method, M] = state("COD"),
    last = d.orders.find((o) => o.user_id === d.u.id);
  effect(() => {
    let live = true;
    Q(null);
    if (d.cart.length) act("quote", { code }, false).then((r) => live && Q(r));
    return () => {
      live = false;
    };
  }, [JSON.stringify(d.cart), code]);
  if (!d.cart.length)
    return (
      <main>
        <h2>Giỏ hàng trống</h2>
        <a href="#shop">Khám phá cửa hàng →</a>
      </main>
    );
  return (
    <main className="split">
      <div>
        <div className="row between">
          <h2>Giỏ hàng</h2>
          <button onClick={() => act("cart", { clear: true })}>
            Xóa tất cả
          </button>
        </div>
        {d.cart.map(({ variant_id: id, quantity: n }) => {
          let v = by(d.product_variants, id),
            p = by(d.products, v.product_id),
            update = (quantity) => act("cart", { id, quantity });
          return (
            <div key={id} className="row cart">
              <Photo url={images(d, v.product_id, v.color_id)[0]?.image_url} />
              <div className="grow">
                <b>{p?.name || "Ngừng bán"}</b>
                <p>
                  {by(d.colors, v.color_id).name} /{" "}
                  {by(d.sizes, v.size_id).name} · {v.sku_code}
                </p>
                {n > v.stock_quantity && (
                  <strong>Chỉ còn {v.stock_quantity}</strong>
                )}
                <div className="row">
                  <button onClick={() => update(n - 1)}>−</button>
                  {n}
                  <button
                    disabled={n >= v.stock_quantity}
                    onClick={() => update(n + 1)}
                  >
                    +
                  </button>
                  <button onClick={() => update(0)}>Xóa</button>
                </div>
              </div>
              {p && money(n * price(p))}
            </div>
          );
        })}
      </div>
      <form
        className="stack panel"
        onSubmit={async (e) => {
          let b = form(e);
          if (
            method === "VNPay Demo" &&
            !confirm(
              "Mô phỏng thanh toán thành công? Không có giao dịch tiền thật.",
            )
          )
            return;
          let r = await act("checkout", {
            ...b,
            code,
            method,
            signature: quote.signature,
          });
          if (r?.url) location.assign(r.url);
          else if (r) go("success/" + r.code);
        }}
      >
        <h2>Giao hàng</h2>
        <input
          name="name"
          required
          placeholder="Người nhận"
          defaultValue={last?.receiver_name || d.u.full_name}
        />
        <input
          name="phone"
          pattern="[0-9]{10}"
          required
          placeholder="Số điện thoại"
          defaultValue={last?.receiver_phone || d.u.phone}
        />
        <input
          name="address"
          required
          placeholder="Địa chỉ nhận hàng"
          defaultValue={last?.shipping_address}
        />
        <select onChange={(e) => M(e.target.value)}>
          <option value="COD">Trả tiền khi nhận hàng (COD)</option>
          <option value="VNPay Demo">VNPay · Mô phỏng tại máy</option>
          {d.sandbox && <option>VNPay Sandbox</option>}
        </select>
        <div className="row">
          <input className="grow" name="voucher" placeholder="Mã ưu đãi" />
          <button
            type="button"
            onClick={(e) => C(e.currentTarget.form.elements.voucher.value)}
          >
            Áp dụng
          </button>
        </div>
        {code && (
          <button type="button" onClick={() => C("")}>
            Bỏ mã {code} ×
          </button>
        )}
        {quote &&
          [
            ["Tạm tính", quote.subtotal],
            ["Phí giao hàng", quote.ship],
            ["Giảm giá", -quote.discount],
            ["Tổng cộng", quote.total],
          ].map(([k, v]) => (
            <div className="row between" key={k}>
              {k}
              <b>{money(v)}</b>
            </div>
          ))}
        <button disabled={!quote} className="dark">
          Đặt hàng
        </button>
      </form>
    </main>
  );
}
export function Orders({ d, act, admin = false, code = "" }) {
  const [f, F] = state({}),
    orders = d.orders.filter(
      (o) =>
        (admin || o.user_id === d.u.id) &&
        (!code || code === o.order_code) &&
        (!f.status || o.order_status == f.status) &&
        (!f.method || f.method === o.payment_method) &&
        (!f.from || day(o.created_at) >= f.from) &&
        (!f.to || day(o.created_at) <= f.to) &&
        (o.order_code + " " + o.receiver_phone).includes(
          (f.q || "").toUpperCase(),
        ),
    );
  const field = (k) => ({ onChange: (e) => F({ ...f, [k]: e.target.value }) });
  return (
    <>
      <h2>{code ? "Đặt hàng thành công" : "Đơn hàng"}</h2>
      {code ? (
        <a href="#orders">Tất cả đơn hàng →</a>
      ) : (
        <div className="row filters">
          <select {...field("status")}>
            <option value="">Tất cả trạng thái</option>
            {statuses.map((x, i) => (
              <option key={x} value={i}>
                {x}
              </option>
            ))}
          </select>
          <input placeholder="Mã đơn / SĐT" {...field("q")} />
          <select {...field("method")}>
            <option value="">Thanh toán</option>
            <option>COD</option>
            <option>VNPay Demo</option>
          </select>
          Từ
          <input type="date" {...field("from")} />
          đến
          <input type="date" {...field("to")} />
        </div>
      )}
      {!orders.length && <p>Chưa có đơn hàng.</p>}
      {orders.map((o) => {
        let s = o.order_status,
          move = (next) => {
            let reason = next === 4 ? prompt("Lý do hủy đơn") : "";
            if (reason !== null) act("status", { id: o.id, next, reason });
          };
        return (
          <section key={o.id} className="panel">
            <div className="row between">
              <b>
                {o.order_code} · {statuses[s]}
              </b>
              {money(o.total_amount)}
            </div>
            <p>
              {o.receiver_name} · {o.receiver_phone} · {o.shipping_address}
            </p>
            <div className="row">
              {o.history.map((h) => (
                <small key={h.id}>
                  ● {statuses[h.to_status]} ·{" "}
                  {new Date(h.created_at).toLocaleString("vi-VN")} {h.note}
                </small>
              ))}
            </div>
            <hr />
            {o.items.map((i) => {
              let v = by(d.product_variants, i.variant_id);
              return (
                <div key={i.id}>
                  <p>
                    {i.product_name} · {i.color_name} / {i.size_name} ·{" "}
                    {v.sku_code} · {i.quantity} × {money(i.unit_price)}
                  </p>
                  {!admin &&
                    s === 3 &&
                    !d.reviews.some(
                      (r) =>
                        r.product_id === v.product_id &&
                        o.items.some((a) => a.id === r.order_item_id),
                    ) && (
                      <form
                        className="row"
                        onSubmit={(e) =>
                          act("review", { ...form(e), id: i.id })
                        }
                      >
                        <select name="rating">
                          {[5, 4, 3, 2, 1].map((n) => (
                            <option value={n} key={n}>
                              {n} ★
                            </option>
                          ))}
                        </select>
                        <input
                          required
                          maxLength={500}
                          placeholder="Nhận xét"
                          name="comment"
                        />
                        <button className="line">Đánh giá</button>
                      </form>
                    )}
                </div>
              );
            })}
            <p>
              {o.payment_method} · {o.payment_status} · Phí giao{" "}
              {money(o.shipping_fee)} · Giảm {money(o.discount_amount)} {o.code}
            </p>
            <div className="row">
              {!admin && o.payment_status === "Chờ thanh toán" && d.sandbox && (
                <button
                  className="dark"
                  onClick={async () => {
                    let r = await act("pay", { id: o.id });
                    if (r) location.assign(r.url);
                  }}
                >
                  Thanh toán Sandbox
                </button>
              )}
              {admin && s < 3 && o.payment_status !== "Chờ thanh toán" && (
                <button className="dark" onClick={() => move(s + 1)}>
                  Chuyển sang {statuses[s + 1]}
                </button>
              )}
              {(s === 0 || (admin && s < 3)) && (
                <button className="line" onClick={() => move(4)}>
                  Hủy đơn
                </button>
              )}
            </div>
          </section>
        );
      })}
    </>
  );
}
function App() {
  let [d, D] = state(null),
    [hash, H] = state(location.hash),
    [msg, T] = state(""),
    [page, arg] = (hash.slice(1) || "home").split("/");
  async function act(op, b?, refresh = true) {
    try {
      let res = await fetch(
          "/api/" + op,
          b
            ? {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(b),
              }
            : {},
        ),
        r = await res.json();
      if (!res.ok) throw Error(r.error);
      if (op === "state") D(r);
      else if (refresh) await act("state");
      return r;
    } catch (e) {
      T(e.message);
      return null;
    }
  }
  effect(() => {
    act("state");
    onhashchange = () => {
      H(location.hash);
      scrollTo(0, 0);
      act("state");
    };
    onfocus = () => act("state");
  }, []);
  effect(() => {
    if (msg) {
      let t = setTimeout(() => T(""), 4200);
      return () => clearTimeout(t);
    }
  }, [msg]);
  effect(() => {
    if (["orders", "admin", "success"].includes(page)) {
      let i = setInterval(() => act("state"), 6000);
      return () => clearInterval(i);
    }
  }, [page]);
  if (!d) return <main>{msg || "ATINO · Đang tải…"}</main>;
  let u = d.u,
    p = by(d.products, arg),
    props = { d, act };
  return (
    <>
      <div className="promo">
        Miễn phí giao hàng từ 500.000 ₫　 ·　 Nhập ATINO10 giảm 10% cho đơn từ
        200.000 ₫
      </div>
      <header>
        <a className="brand" href="#home">
          ATINO
        </a>
        <nav>
          <a href="#shop">Sản phẩm</a>
          <details>
            <summary>Danh mục ﹀</summary>
            <aside>
              {d.categories.map((c) => (
                <a
                  key={c.id}
                  href={"#cat/" + c.id}
                  onClick={(e) =>
                    (e.currentTarget.closest("details").open = false)
                  }
                >
                  {c.name}
                </a>
              ))}
            </aside>
          </details>
          <details>
            <summary>Bộ sưu tập ﹀</summary>
            <aside>
              {d.collections.map((c) => (
                <a
                  key={c.id}
                  href={"#collection/" + c.id}
                  onClick={(e) =>
                    (e.currentTarget.closest("details").open = false)
                  }
                >
                  {c.name}
                </a>
              ))}
            </aside>
          </details>
          {u?.role_id === 1 && <a href="#admin">Quản trị</a>}
        </nav>
        <div className="row tools">
          <a title="Tìm kiếm" href="#shop">
            <svg viewBox="0 0 24 24">
              <circle cx="10" cy="10" r="7" />
              <path d="m15 15 6 6" />
            </svg>
          </a>
          <a
            href={u ? "#orders" : "#login"}
            title={u ? "Đơn hàng" : "Đăng nhập"}
          >
            <svg viewBox="0 0 24 24">
              <circle cx="12" cy="7" r="4" />
              <path d="M4 22a8 8 0 0 1 16 0" />
            </svg>
          </a>
          <a href="#cart" title="Giỏ hàng">
            <svg viewBox="0 0 24 24">
              <path d="M4 8h16l1 13H3zM8 9V6a4 4 0 0 1 8 0v3" />
            </svg>
            <b>{d.cart.reduce((a, x) => a + x.quantity, 0)}</b>
          </a>
          {u && (
            <button
              onClick={async () => {
                await act("logout", {});
                go("home");
              }}
            >
              Đăng xuất
            </button>
          )}
        </div>
      </header>
      {msg && (
        <button className="toast" onClick={() => T("")}>
          {msg} ×
        </button>
      )}
      {page === "login" ||
      (!u && ["orders", "cart", "admin", "success"].includes(page)) ? (
        <Login act={act} />
      ) : page === "cart" ? (
        <Cart {...props} />
      ) : page === "admin" ? (
        <main>
          {u.role_id === 1 ? <Admin {...props} /> : "Không có quyền quản trị"}
        </main>
      ) : ["orders", "success"].includes(page) ? (
        <main>
          <Orders {...props} code={arg} />
        </main>
      ) : page === "item" ? (
        <main>
          {p ? <Item key={hash} {...props} p={p} detail /> : "Sản phẩm đã ẩn"}
        </main>
      ) : (
        <Shop key={hash} {...props} page={page} arg={arg} />
      )}
      <footer className="row between">
        <a className="brand" href="#home">
          ATINO
        </a>
        <span>Thời trang nam　 /　 Dự án học tập · Nhóm 15</span>
        <a href="#orders">Theo dõi đơn hàng ↗</a>
      </footer>
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);
