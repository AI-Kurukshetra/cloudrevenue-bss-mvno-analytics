"use client";

import { useEffect, useState } from "react";
import AdminShell from "@/components/admin/admin-shell";
import ListingPanel from "@/components/ui/listing-panel";
import ListingToolbar from "@/components/ui/listing-toolbar";
import PaginationControls from "@/components/ui/pagination-controls";
import { toastError, toastSuccess } from "@/lib/client/toast";

type Product = { id: string; code: string; name: string; service_type: string; status: string };
type RateCard = { id: string; service_type: string; unit_type: string; rate_per_unit: number; currency: string; status: string };
type Plan = {
  id: string;
  code: string;
  name: string;
  billing_type: string;
  recurring_fee: number;
  currency: string;
  status: string;
  products?: { code: string; name: string; service_type: string };
};

export default function CatalogPage() {
  const PAGE_SIZE = 10;
  const defaultProductForm = () => ({
    code: "",
    name: "",
    service_type: "voice",
    status: "active",
  });
  const defaultPlanForm = (productId = "") => ({
    product_id: productId,
    code: "",
    name: "",
    billing_type: "prepaid",
    recurring_fee: 0,
    currency: "USD",
    status: "active",
  });
  const defaultRateCardForm = () => ({
    service_type: "voice",
    unit_type: "seconds",
    rate_per_unit: 0.01,
    currency: "USD",
    status: "active",
  });
  const [products, setProducts] = useState<Product[]>([]);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [rateCards, setRateCards] = useState<RateCard[]>([]);
  const [productsPage, setProductsPage] = useState(1);
  const [plansPage, setPlansPage] = useState(1);
  const [ratesPage, setRatesPage] = useState(1);
  const [productSearch, setProductSearch] = useState("");
  const [planSearch, setPlanSearch] = useState("");
  const [rateSearch, setRateSearch] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [productForm, setProductForm] = useState(defaultProductForm);
  const [planForm, setPlanForm] = useState(defaultPlanForm);
  const [rateCardForm, setRateCardForm] = useState(defaultRateCardForm);

  async function load() {
    const [productsRes, plansRes, rateRes] = await Promise.all([
      fetch("/api/v1/products"),
      fetch("/api/v1/plans"),
      fetch("/api/v1/rate-cards"),
    ]);
    const productsJson = await productsRes.json();
    const plansJson = await plansRes.json();
    const rateJson = await rateRes.json();
    if (!productsRes.ok) {
      const message = productsJson.error || "Failed to load products";
      setError(message);
      toastError(message);
      return;
    }
    if (!plansRes.ok) {
      const message = plansJson.error || "Failed to load plans";
      setError(message);
      toastError(message);
      return;
    }
    if (!rateRes.ok) {
      const message = rateJson.error || "Failed to load rate cards";
      setError(message);
      toastError(message);
      return;
    }
    setProducts(productsJson.data || []);
    setPlans(plansJson.data || []);
    setRateCards(rateJson.data || []);
    if (!planForm.product_id && productsJson.data?.[0]?.id) {
      setPlanForm(defaultPlanForm(productsJson.data[0].id));
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function addProduct(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const res = await fetch("/api/v1/products", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(productForm),
    });
    const json = await res.json();
    if (!res.ok) {
      const message = json.error || "Failed to create product";
      setError(message);
      toastError(message);
      return;
    }
    toastSuccess("Product added successfully");
    setProductForm(defaultProductForm());
    load();
  }

  async function addPlan(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const res = await fetch("/api/v1/plans", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(planForm),
    });
    const json = await res.json();
    if (!res.ok) {
      const message = json.error || "Failed to create plan";
      setError(message);
      toastError(message);
      return;
    }
    toastSuccess("Plan added successfully");
    setPlanForm(defaultPlanForm(products[0]?.id || ""));
    load();
  }

  async function addRateCard(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const res = await fetch("/api/v1/rate-cards", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(rateCardForm),
    });
    const json = await res.json();
    if (!res.ok) {
      const message = json.error || "Failed to save rate card";
      setError(message);
      toastError(message);
      return;
    }
    toastSuccess("Rate card saved successfully");
    setRateCardForm(defaultRateCardForm());
    load();
  }

  const filteredProducts = products.filter((row) => {
    const query = productSearch.trim().toLowerCase();
    return query === "" || row.code.toLowerCase().includes(query) || row.name.toLowerCase().includes(query);
  });
  const filteredPlans = plans.filter((row) => {
    const query = planSearch.trim().toLowerCase();
    return (
      query === "" ||
      row.code.toLowerCase().includes(query) ||
      row.name.toLowerCase().includes(query) ||
      (row.products?.name || "").toLowerCase().includes(query)
    );
  });
  const filteredRates = rateCards.filter((row) => {
    const query = rateSearch.trim().toLowerCase();
    return query === "" || row.service_type.toLowerCase().includes(query) || row.unit_type.toLowerCase().includes(query);
  });

  const productsTotal = Math.max(1, Math.ceil(filteredProducts.length / PAGE_SIZE));
  const plansTotal = Math.max(1, Math.ceil(filteredPlans.length / PAGE_SIZE));
  const ratesTotal = Math.max(1, Math.ceil(filteredRates.length / PAGE_SIZE));
  const pagedProducts = filteredProducts.slice((productsPage - 1) * PAGE_SIZE, productsPage * PAGE_SIZE);
  const pagedPlans = filteredPlans.slice((plansPage - 1) * PAGE_SIZE, plansPage * PAGE_SIZE);
  const pagedRates = filteredRates.slice((ratesPage - 1) * PAGE_SIZE, ratesPage * PAGE_SIZE);

  return (
    <AdminShell title="Product & Plan Catalog">
      <div className="grid gap-6 lg:grid-cols-2">
        <form onSubmit={addProduct} className="space-y-3 rounded-xl border border-white/10 bg-slate-900/50 p-4">
          <h2 className="text-lg font-semibold text-white">Create Product</h2>
          <input className="w-full rounded-lg border border-white/20 bg-slate-900/80 px-3 py-2 text-white" placeholder="Code (VOICE_BASIC)" value={productForm.code} onChange={(e) => setProductForm({ ...productForm, code: e.target.value })} />
          <input className="w-full rounded-lg border border-white/20 bg-slate-900/80 px-3 py-2 text-white" placeholder="Name" value={productForm.name} onChange={(e) => setProductForm({ ...productForm, name: e.target.value })} />
          <select className="w-full rounded-lg border border-white/20 bg-slate-900/80 px-3 py-2 text-white" value={productForm.service_type} onChange={(e) => setProductForm({ ...productForm, service_type: e.target.value })}>
            <option value="voice">Voice</option>
            <option value="sms">SMS</option>
            <option value="data">Data</option>
            <option value="bundle">Bundle</option>
            <option value="addon">Addon</option>
          </select>
          <button className="rounded-lg bg-cyan-500 px-4 py-2 font-medium text-slate-950 hover:bg-cyan-400">Add Product</button>
        </form>

        <form onSubmit={addPlan} className="space-y-3 rounded-xl border border-white/10 bg-slate-900/50 p-4">
          <h2 className="text-lg font-semibold text-white">Create Plan</h2>
          <select className="w-full rounded-lg border border-white/20 bg-slate-900/80 px-3 py-2 text-white" value={planForm.product_id} onChange={(e) => setPlanForm({ ...planForm, product_id: e.target.value })}>
            {pagedProducts.map((p) => (
              <option key={p.id} value={p.id}>
                {p.code} - {p.name}
              </option>
            ))}
          </select>
          <input className="w-full rounded-lg border border-white/20 bg-slate-900/80 px-3 py-2 text-white" placeholder="Code (PLAN_PRE_1)" value={planForm.code} onChange={(e) => setPlanForm({ ...planForm, code: e.target.value })} />
          <input className="w-full rounded-lg border border-white/20 bg-slate-900/80 px-3 py-2 text-white" placeholder="Name" value={planForm.name} onChange={(e) => setPlanForm({ ...planForm, name: e.target.value })} />
          <input className="w-full rounded-lg border border-white/20 bg-slate-900/80 px-3 py-2 text-white" placeholder="Recurring fee" type="number" value={planForm.recurring_fee} onChange={(e) => setPlanForm({ ...planForm, recurring_fee: Number(e.target.value) })} />
          <select className="w-full rounded-lg border border-white/20 bg-slate-900/80 px-3 py-2 text-white" value={planForm.billing_type} onChange={(e) => setPlanForm({ ...planForm, billing_type: e.target.value })}>
            <option value="prepaid">Prepaid</option>
            <option value="postpaid">Postpaid</option>
          </select>
          <button className="rounded-lg bg-cyan-500 px-4 py-2 font-medium text-slate-950 hover:bg-cyan-400">Add Plan</button>
        </form>
      </div>

      {error ? <p className="mt-4 text-sm text-red-300">{error}</p> : null}

      <div className="mt-8 grid gap-6 lg:grid-cols-3">
        <div>
          <h3 className="mb-2 font-semibold text-white">Products</h3>
          <ListingToolbar
            searchValue={productSearch}
            onSearchChange={(value) => {
              setProductSearch(value);
              setProductsPage(1);
            }}
            searchPlaceholder="Search products"
            resultLabel={`${filteredProducts.length} products`}
          />
          <ListingPanel footer={<PaginationControls page={productsPage} totalPages={productsTotal} onPageChange={setProductsPage} />}>
          <ul className="space-y-2 p-4">
            {pagedProducts.map((p) => (
              <li key={p.id} className="rounded-lg border border-white/10 bg-slate-900/50 p-3 text-sm text-slate-100">
                {p.code} - {p.name} ({p.service_type})
              </li>
            ))}
          </ul>
          </ListingPanel>
        </div>
        <div>
          <h3 className="mb-2 font-semibold text-white">Plans</h3>
          <ListingToolbar
            searchValue={planSearch}
            onSearchChange={(value) => {
              setPlanSearch(value);
              setPlansPage(1);
            }}
            searchPlaceholder="Search plans"
            resultLabel={`${filteredPlans.length} plans`}
          />
          <ListingPanel footer={<PaginationControls page={plansPage} totalPages={plansTotal} onPageChange={setPlansPage} />}>
          <ul className="space-y-2 p-4">
            {pagedPlans.map((p) => (
              <li key={p.id} className="rounded-lg border border-white/10 bg-slate-900/50 p-3 text-sm text-slate-100">
                {p.code} - {p.name} [{p.billing_type}] ${p.recurring_fee}/{p.currency}
              </li>
            ))}
          </ul>
          </ListingPanel>
        </div>
        <div>
          <form onSubmit={addRateCard} className="mb-3 space-y-2 rounded-xl border border-white/10 bg-slate-900/50 p-3">
            <h3 className="font-semibold text-white">Rate Cards</h3>
            <div className="grid grid-cols-2 gap-2">
              <select className="rounded border border-white/20 bg-slate-900/80 px-2 py-1 text-sm text-white" value={rateCardForm.service_type} onChange={(e) => setRateCardForm({ ...rateCardForm, service_type: e.target.value, unit_type: e.target.value === "voice" ? "seconds" : e.target.value === "sms" ? "messages" : "mb" })}>
                <option value="voice">Voice</option>
                <option value="sms">SMS</option>
                <option value="data">Data</option>
              </select>
              <input className="rounded border border-white/20 bg-slate-900/80 px-2 py-1 text-sm text-white" type="number" step="0.0001" value={rateCardForm.rate_per_unit} onChange={(e) => setRateCardForm({ ...rateCardForm, rate_per_unit: Number(e.target.value) })} />
            </div>
            <button className="rounded bg-cyan-500 px-3 py-1 text-sm font-medium text-slate-950">Save Rate</button>
          </form>
          <ListingToolbar
            searchValue={rateSearch}
            onSearchChange={(value) => {
              setRateSearch(value);
              setRatesPage(1);
            }}
            searchPlaceholder="Search rate cards"
            resultLabel={`${filteredRates.length} rate cards`}
          />
          <ListingPanel footer={<PaginationControls page={ratesPage} totalPages={ratesTotal} onPageChange={setRatesPage} />}>
          <ul className="space-y-2 p-4">
            {pagedRates.map((r) => (
              <li key={r.id} className="rounded-lg border border-white/10 bg-slate-900/50 p-3 text-sm text-slate-100">
                {r.service_type.toUpperCase()} ({r.unit_type}) = {r.rate_per_unit}/{r.currency}
              </li>
            ))}
          </ul>
          </ListingPanel>
        </div>
      </div>
    </AdminShell>
  );
}
