import { useEffect, useRef, useState } from 'react';

const usd = (n) => n.toLocaleString('en-US', { style: 'currency', currency: 'USD' });
const when = (iso) =>
  new Date(iso).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
const readQuery = () => new URLSearchParams(location.search).get('q') ?? '';

const WHY_NO_PRICE = {
  no_api: 'Price shown on their site',
  not_found: 'No matching listing found',
  error: 'Price check failed, try their site',
};

export default function App() {
  const [text, setText] = useState(readQuery);
  const [query, setQuery] = useState(readQuery);
  const [state, setState] = useState({ status: 'idle' });
  const [popular, setPopular] = useState([]);

  useEffect(() => {
    fetch('/api/popular')
      .then((r) => r.json())
      .then((d) => setPopular(d.items))
      .catch(() => {}); // search still works without the list
    const onBack = () => {
      setText(readQuery());
      setQuery(readQuery());
    };
    addEventListener('popstate', onBack);
    return () => removeEventListener('popstate', onBack);
  }, []);

  useEffect(() => {
    if (!query) return setState({ status: 'idle' });
    const ctl = new AbortController();
    setState({ status: 'loading' });
    fetch(`/api/compare?q=${encodeURIComponent(query)}`, { signal: ctl.signal })
      .then((r) => r.json())
      .then((d) => setState(d.error ? { status: 'error', ...d } : { status: 'done', ...d }))
      .catch((e) => {
        if (e.name !== 'AbortError') {
          setState({ status: 'error', error: 'We couldn’t check prices. Try again in a minute.' });
        }
      });
    return () => ctl.abort();
  }, [query]);

  const go = (q, label = q) => {
    const next = q.trim();
    if (next && next !== query) history.pushState(null, '', `?q=${encodeURIComponent(next)}`);
    setText(label);
    setQuery(next);
    scrollTo(0, 0);
  };

  return (
    <main>
      <h1><a href="/">Compare store prices</a></h1>
      <form onSubmit={(e) => { e.preventDefault(); go(text); }}>
        <label htmlFor="q">Product name, barcode or store link</label>
        <div className="row">
          <input id="q" value={text} onChange={(e) => setText(e.target.value)} list="names"
            placeholder="Ninja Creami" maxLength={1000} autoComplete="off" />
          <button type="submit">Compare</button>
        </div>
        <datalist id="names">{popular.map((p) => <option key={p.upc ?? p.name} value={p.name} />)}</datalist>
      </form>

      <div aria-live="polite">
        {state.status === 'loading' && <p className="note">Checking stores…</p>}
        {state.status === 'error' && (
          <p className="note">
            {state.error} {state.link && <a href={state.link} rel="sponsored nofollow noopener" target="_blank">See it on Amazon</a>}
          </p>
        )}
        {state.status === 'done' && <Results {...state} />}
      </div>

      {state.status === 'idle' && <Popular items={popular} go={go} />}

      <footer>
        <p>We may earn a commission when you buy through links on this page. As an Amazon Associate we earn from qualifying purchases.</p>
        <p>Prices and availability are accurate as of the time shown and can change. The price on the store’s site at checkout is the one that applies.</p>
      </footer>
    </main>
  );
}

function Results({ product, offers, lowest, savings, checkedAt, demo }) {
  const priced = offers.some((o) => o.price != null);
  return (
    <section>
      {demo && <p className="demo">Demo mode: these prices are made up.</p>}
      <div className="product">
        {product.image && <img src={product.image} alt="" />}
        <div>
          <h2>{product.title}</h2>
          {savings > 0 && <p className="saving">{usd(savings)} between the highest and lowest price we found</p>}
          {priced && <p className="note">Checked {when(checkedAt)}. Tax not included.</p>}
        </div>
      </div>
      <ul className="offers">
        {offers.map((o) => (
          <li key={o.store} className={o.store === lowest ? 'low' : ''}>
            <div className="store">
              <strong>{o.name}</strong>
              {o.store === lowest && <span className="tag">Lowest price found</span>}
              {o.match === 'similar' && <small>Similar listing, check it’s the same: {o.title}</small>}
              {o.price == null && <small>{WHY_NO_PRICE[o.reason]}</small>}
            </div>
            {o.price != null && (
              <div className="price">
                {usd(o.total)}
                {o.shipping > 0 && <small>includes {usd(o.shipping)} shipping</small>}
              </div>
            )}
            {/* A direct link that names the store: Amazon bans hidden destinations. */}
            <a className="buy" href={o.url} target="_blank" rel="sponsored nofollow noopener">
              {o.price != null ? `View at ${o.name}` : `Check ${o.name}`}
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Popular({ items, go }) {
  const [category, setCategory] = useState('');
  const [limit, setLimit] = useState(24);
  const categories = [...new Set(items.map((p) => p.category))];
  const shown = items.filter((p) => !category || p.category === category);
  if (!items.length) return null;
  return (
    <section>
      <div className="head">
        <h2>Popular products</h2>
        <select aria-label="Category" value={category} onChange={(e) => { setCategory(e.target.value); setLimit(24); }}>
          <option value="">All categories</option>
          {categories.map((c) => <option key={c}>{c}</option>)}
        </select>
      </div>
      <ul className="popular">
        {shown.slice(0, limit).map((p) => (
          <li key={p.upc ?? p.name}>
            <button onClick={() => go(p.upc ?? p.name, p.name)}>
              <span>{p.name}</span>
              {p.low != null && <small>{usd(p.low)} at {p.store}, {when(p.checkedAt)}</small>}
            </button>
          </li>
        ))}
      </ul>
      {shown.length > limit && <button className="more" onClick={() => setLimit(limit + 48)}>Show more</button>}
    </section>
  );
}
