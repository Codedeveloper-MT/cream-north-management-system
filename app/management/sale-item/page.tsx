import Link from "next/link";

export default function SaleItemPage() {
  return (
    <section>
      <h1>Sale management has moved</h1>
      <p>Manage menu prices and sale promotions from the Sales Summary.</p>
      <Link href="/management/sales-summary">Open Sales Summary</Link>
    </section>
  );
}