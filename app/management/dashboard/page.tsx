"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  getStaffDashboardSummary,
  type StaffDashboardSummary,
} from "@/features/orders/services/staff-dashboard";
import {
  isAuthSessionMissingError,
  isStaffLoggedIn,
} from "@/features/auth/services/auth";
import styles from "./dashboard.module.css";
import managementStyles from "@/components/layout/management.module.css";

function formatPrice(value: number): string {
  return new Intl.NumberFormat("en-ZA", {
    style: "currency",
    currency: "ZAR",
  }).format(value);
}

function formatTrend(current: number, previous: number) {
  if (previous === 0) {
    return {
      label: current === 0 ? "No activity yesterday" : "New since yesterday",
      isPositive: true,
    };
  }

  const percentage = ((current - previous) / previous) * 100;
  return {
    label: `${percentage >= 0 ? "↑" : "↓"} ${Math.abs(percentage).toFixed(1)}% vs yesterday`,
    isPositive: percentage >= 0,
  };
}

function getOrderStatus(status: string): string {
  if (status === "pending") return "Received";
  if (status === "confirmed") return "Preparing";
  if (status === "ready") return "Ready";
  if (status === "completed") return "Collected";
  return status.replaceAll("_", " ");
}

export default function ManagementDashboardPage() {
  const router = useRouter();
  const [summary, setSummary] = useState<StaffDashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [todayLabel, setTodayLabel] = useState("");
  const [greeting, setGreeting] = useState("Welcome back");
  const [showLoginSuccess, setShowLoginSuccess] = useState(false);

  useEffect(() => {
    let hideTimeout: number | undefined;
    const initializeTimeout = window.setTimeout(() => {
      const now = new Date();
      setTodayLabel(
        new Intl.DateTimeFormat("en-ZA", {
          weekday: "long",
          day: "numeric",
          month: "long",
          year: "numeric",
          timeZone: "Africa/Johannesburg",
        }).format(now),
      );
      const southAfricanHour = Number(
        new Intl.DateTimeFormat("en-ZA", {
          hour: "numeric",
          hourCycle: "h23",
          timeZone: "Africa/Johannesburg",
        }).format(now),
      );
      setGreeting(
        southAfricanHour < 12
          ? "Good morning, welcome back"
          : southAfricanHour < 17
            ? "Good afternoon, welcome back"
            : "Good evening, welcome back",
      );

      if (window.sessionStorage.getItem("staff-login-success") !== "true") return;

      window.sessionStorage.removeItem("staff-login-success");
      setShowLoginSuccess(true);
      hideTimeout = window.setTimeout(() => setShowLoginSuccess(false), 5000);
    }, 0);

    return () => {
      window.clearTimeout(initializeTimeout);
      if (hideTimeout !== undefined) window.clearTimeout(hideTimeout);
    };
  }, []);

  useEffect(() => {
    let active = true;

    async function loadDashboard() {
      try {
        if (!(await isStaffLoggedIn())) {
          router.replace("/management/manangement-system");
          return;
        }

        const data = await getStaffDashboardSummary();
        if (active) setSummary(data);
      } catch (cause) {
        if (active) {
          if (isAuthSessionMissingError(cause)) {
            router.replace("/management/manangement-system");
            return;
          }
          setError(
            cause instanceof Error
              ? cause.message
              : "Unable to load the staff dashboard.",
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadDashboard();
    return () => {
      active = false;
    };
  }, [router]);

  const salesTrend = useMemo(
    () => summary && formatTrend(summary.todaySales, summary.yesterdaySales),
    [summary],
  );
  const ordersTrend = useMemo(
    () =>
      summary &&
      formatTrend(summary.todayOrderCount, summary.yesterdayOrderCount),
    [summary],
  );
  const completionRate = summary && summary.todayOrderCount > 0
    ? Math.round((summary.completedCount / summary.todayOrderCount) * 100)
    : 0;
  const chartMaximum = Math.max(
    ...(summary?.dailySales.map((day) => day.total) ?? [0]),
    1,
  );

  return (
    <section className={styles.dashboard} aria-labelledby="dashboard-title">
      {showLoginSuccess && (
        <p className={managementStyles.successToast} role="status" aria-live="polite">
          Staff signed in successfully.
        </p>
      )}

      <header className={styles.welcome}>
        <div>
          <p className={styles.date}>{todayLabel}</p>
          <h1 id="dashboard-title">{greeting} <span aria-hidden="true">✦</span></h1>
        </div>
        <div className={styles.headerActions}>
          <span className={styles.liveBadge}><i aria-hidden="true" /> Live dashboard</span>
          <Link className={styles.createButton} href="/management/new-order">
            + Create new order
          </Link>
        </div>
      </header>

      <section className={styles.overview} aria-labelledby="overview-title">
        <div className={styles.sectionHeading}>
          <div>
            <h2 id="overview-title">Business overview</h2>
            <p>Here&apos;s what&apos;s happening at Cream North today.</p>
          </div>
        </div>

        {error && <p className={styles.error} role="alert">{error}</p>}
        {loading && <p className={styles.loading} role="status">Loading today&apos;s business overview…</p>}
        {!loading && summary && (
          <div className={styles.metrics}>
            <MetricCard
              label="Today’s sales"
              value={formatPrice(summary.todaySales)}
              detail={salesTrend?.label ?? ""}
              positive={salesTrend?.isPositive ?? true}
              icon="R"
              iconTone="gold"
            />
            <MetricCard
              label="Total orders"
              value={String(summary.todayOrderCount)}
              detail={ordersTrend?.label ?? ""}
              positive={ordersTrend?.isPositive ?? true}
              icon="▤"
              iconTone="neutral"
              footer="Today"
            />
            <MetricCard
              label="In progress"
              value={String(summary.inProgressCount)}
              detail="Orders being prepared"
              icon="◷"
              iconTone="orange"
              progress={
                summary.todayOrderCount > 0
                  ? (summary.inProgressCount / summary.todayOrderCount) * 100
                  : 0
              }
            />
            <MetricCard
              label="Completed orders"
              value={String(summary.completedCount)}
              detail={`${completionRate}% completion rate`}
              positive
              icon="✓"
              iconTone="green"
              progress={completionRate}
            />
          </div>
        )}
      </section>

      {summary && (
        <>
          <div className={styles.contentGrid}>
            <section className={styles.panel} aria-labelledby="recent-orders-title">
              <div className={styles.panelHeading}>
                <div>
                  <h2 id="recent-orders-title">Recent orders</h2>
                  <p>Keep track of your latest customer orders.</p>
                </div>
                <Link href="/management/customer-orders">View all orders →</Link>
              </div>
              {summary.recentOrders.length === 0 ? (
                <p className={styles.empty}>No orders have been recorded yet.</p>
              ) : (
                <div className={styles.tableWrap}>
                  <table className={styles.orderTable}>
                    <thead>
                      <tr>
                        <th>Order</th>
                        <th>Customer</th>
                        <th>Items</th>
                        <th>Total</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {summary.recentOrders.map((order) => (
                        <tr key={order.id}>
                          <td><Link href="/management/customer-orders">#{order.orderNumber}</Link></td>
                          <td>{order.customerName}</td>
                          <td>{order.itemCount} {order.itemCount === 1 ? "item" : "items"}</td>
                          <td>{formatPrice(order.totalAmount)}</td>
                          <td>
                            <span
                              className={
                                order.status === "completed"
                                  ? styles.completedBadge
                                  : styles.inProgressBadge
                              }
                            >
                              {getOrderStatus(order.status)}
                            </span>
                            {order.orderSource === "staff" &&
                              order.paymentMethod !== "online" &&
                              order.paymentStatus === "pending" && (
                                <small className={styles.paymentPending}>Payment pending</small>
                              )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <section className={styles.panel} aria-labelledby="popular-products-title">
              <div className={styles.panelHeading}>
                <div>
                  <h2 id="popular-products-title">Popular products</h2>
                  <p>Your customers&apos; favourites.</p>
                </div>
                <span className={styles.periodLabel}>This week</span>
              </div>
              {summary.popularProducts.length === 0 ? (
                <p className={styles.empty}>Paid orders will show your popular products here.</p>
              ) : (
                <ul className={styles.popularList}>
                  {summary.popularProducts.map((product) => (
                    <li key={product.name}>
                      <span className={styles.productIcon} aria-hidden="true">
                        {product.name.toLowerCase().includes("waffle") ? "▧" : "✦"}
                      </span>
                      <span className={styles.productDetails}>
                        <strong>{product.name}</strong>
                        <small>{product.quantitySold} sold this week</small>
                      </span>
                      <strong className={styles.productPrice}>{formatPrice(product.price)}</strong>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          <div className={styles.bottomGrid}>
            <section
              className={styles.panel}
              id="sales-snapshot"
              aria-labelledby="sales-snapshot-title"
            >
              <div className={styles.panelHeading}>
                <div>
                  <h2 id="sales-snapshot-title">Sales snapshot</h2>
                  <p>A quick look at your weekly performance.</p>
                </div>
                <span className={styles.periodLabel}>Last 7 days</span>
              </div>
              <div className={styles.chart} role="img" aria-label="Paid sales for the last seven days">
                <div className={styles.chartScale} aria-hidden="true">
                  <span>{formatCompactCurrency(chartMaximum)}</span>
                  <span>{formatCompactCurrency(chartMaximum / 2)}</span>
                  <span>R0</span>
                </div>
                <div className={styles.bars}>
                  {summary.dailySales.map((day, index) => {
                    const height = Math.max(4, (day.total / chartMaximum) * 100);
                    const date = new Date(`${day.date}T12:00:00+02:00`);
                    const label = new Intl.DateTimeFormat("en-ZA", {
                      weekday: "short",
                      timeZone: "Africa/Johannesburg",
                    }).format(date);
                    return (
                      <div className={styles.barColumn} key={day.date}>
                        <div
                          className={`${styles.bar} ${index % 2 === 1 ? styles.barDark : ""}`}
                          style={{ height: `${height}%` }}
                          title={`${label}: ${formatPrice(day.total)}`}
                        />
                        <span>{label}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>

            <section className={styles.panel} aria-labelledby="quick-actions-title">
              <div className={styles.panelHeading}>
                <div>
                  <h2 id="quick-actions-title">Quick actions</h2>
                  <p>Shortcuts for your daily tasks.</p>
                </div>
              </div>
              <div className={styles.quickActions}>
                <QuickAction
                  href="/management/new-order"
                  icon="+"
                  title="Create an order"
                  description="Capture a new customer order"
                />
                <QuickAction
                  href="/management/uploading-menu"
                  icon="◇"
                  title="Manage products"
                  description="Update your menu and prices"
                />
                <QuickAction
                  href="/management/dashboard#sales-snapshot"
                  icon="↗"
                  title="View sales report"
                  description="Review recent sales performance"
                />
              </div>
            </section>
          </div>
        </>
      )}
    </section>
  );
}

function formatCompactCurrency(value: number): string {
  return new Intl.NumberFormat("en-ZA", {
    style: "currency",
    currency: "ZAR",
    notation: "compact",
    maximumFractionDigits: 0,
  }).format(value);
}

function MetricCard({
  label,
  value,
  detail,
  positive,
  icon,
  iconTone,
  footer,
  progress,
}: {
  label: string;
  value: string;
  detail: string;
  positive?: boolean;
  icon: string;
  iconTone: "gold" | "neutral" | "orange" | "green";
  footer?: string;
  progress?: number;
}) {
  return (
    <article className={styles.metricCard}>
      <div className={styles.metricTop}>
        <span>{label}</span>
        <span className={`${styles.metricIcon} ${styles[iconTone]}`}>{icon}</span>
      </div>
      <strong className={styles.metricValue}>{value}</strong>
      <p className={positive ? styles.positiveDetail : styles.metricDetail}>{detail}</p>
      {progress !== undefined ? (
        <div className={styles.progressTrack} aria-hidden="true">
          <span style={{ width: `${Math.min(Math.max(progress, 0), 100)}%` }} />
        </div>
      ) : footer ? (
        <span className={styles.metricFooter}>{footer}</span>
      ) : (
        <span className={styles.metricSparkline} aria-hidden="true">▁▂▃▅▆</span>
      )}
    </article>
  );
}

function QuickAction({
  href,
  icon,
  title,
  description,
}: {
  href: string;
  icon: string;
  title: string;
  description: string;
}) {
  return (
    <Link href={href} className={styles.quickAction}>
      <span className={styles.quickIcon} aria-hidden="true">{icon}</span>
      <span>
        <strong>{title}</strong>
        <small>{description}</small>
      </span>
      <span className={styles.quickArrow} aria-hidden="true">→</span>
    </Link>
  );
}
