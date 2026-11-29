"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";
import { useRouter } from "next/navigation";
import type { SupabaseClient } from "@supabase/supabase-js";
import Image from "next/image";
import { createClient } from "@/lib/supabase/client";
import styles from "@/features/menu/components/PriceChangeManagement.module.css";

type StaffRole = "admin" | "staff";
type ProductStatus = "pending" | "approved" | "rejected";
type RequestStatus = "pending" | "approved" | "rejected";
type Filter = "all" | ProductStatus;
type PromotionType =
  | "Special Offer"
  | "Limited-Time Offer"
  | "Weekend Special"
  | "Daily Special"
  | "Seasonal Promotion"
  | "Clearance Sale"
  | "Happy Hour"
  | "Other";

const TABLE = "menu_items";
const IMAGE_BUCKET = "menu-item";
const PROMOTION_TYPES: PromotionType[] = [
  "Special Offer",
  "Limited-Time Offer",
  "Weekend Special",
  "Daily Special",
  "Seasonal Promotion",
  "Clearance Sale",
  "Happy Hour",
  "Other",
];
const STATUS_LABEL: Record<ProductStatus, string> = {
  pending: "Pending approval",
  approved: "Approved",
  rejected: "Rejected",
};

type MenuProduct = {
  id: string;
  name: string;
  category: string | null;
  images: string[];
  note: string | null;
  price: number;
  regular_price: number;
  is_on_sale: boolean;
  promotion_type: PromotionType | null;
  promotion_note: string | null;
  promotion_start_date: string | null;
  promotion_end_date: string | null;
  status: ProductStatus;
  is_available: boolean;
  rejection_reason: string | null;
  created_by: string | null;
};

type PriceRequest = {
  id: string;
  menu_item_id: string;
  requested_by: string;
  old_price: number;
  requested_price: number;
  is_sale: boolean;
  original_price: number | null;
  promotion_type: PromotionType | null;
  promotion_note: string | null;
  promotion_start_date: string | null;
  promotion_end_date: string | null;
  status: RequestStatus;
  created_at: string;
};

type AccessState =
  | { status: "loading" }
  | { status: "redirecting" }
  | { status: "error"; message: string }
  | {
      status: "ready";
      supabase: ReturnType<typeof createClient>;
      userId: string;
      role: StaffRole;
    };

function getErrorMessage(cause: unknown, fallback: string): string {
  if (cause instanceof Error) return cause.message;
  if (
    typeof cause === "object" &&
    cause !== null &&
    "message" in cause &&
    typeof cause.message === "string"
  ) {
    return cause.message;
  }
  return fallback;
}

function formatPrice(price: number): string {
  return new Intl.NumberFormat("en-ZA", {
    style: "currency",
    currency: "ZAR",
  }).format(Number(price));
}

function formatDate(value: string): string {
  return new Intl.DateTimeFormat("en-ZA", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function formatPromotionDate(value: string): string {
  return new Intl.DateTimeFormat("en-ZA", { dateStyle: "medium" }).format(
    new Date(`${value}T12:00:00`)
  );
}

function toDateInputValue(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

function getDefaultPromotionDates(): { startDate: string; endDate: string } {
  const start = new Date();
  const end = new Date(start);
  end.setDate(end.getDate() + 7);
  return {
    startDate: toDateInputValue(start),
    endDate: toDateInputValue(end),
  };
}

async function fetchPriceData(
  supabase: SupabaseClient
): Promise<{ products: MenuProduct[]; requests: PriceRequest[] }> {
  const [productResult, requestResult] = await Promise.all([
    supabase
      .from(TABLE)
      .select("id,name,category,images,note,price,regular_price,is_on_sale,promotion_type,promotion_note,promotion_start_date,promotion_end_date,is_available,status,rejection_reason,created_by")
      .order("name", { ascending: true }),
    supabase
      .from("menu_item_price_requests")
      .select("id,menu_item_id,requested_by,old_price,requested_price,is_sale,original_price,promotion_type,promotion_note,promotion_start_date,promotion_end_date,status,created_at")
      .order("created_at", { ascending: false }),
  ]);

  if (productResult.error) throw productResult.error;
  if (requestResult.error) throw requestResult.error;

  return {
    products: (productResult.data ?? []) as MenuProduct[],
    requests: (requestResult.data ?? []) as PriceRequest[],
  };
}

export default function PriceChangeManagement() {
  const router = useRouter();
  const [access, setAccess] = useState<AccessState>({ status: "loading" });

  useEffect(() => {
    let active = true;

    async function loadStaffAccess() {
      try {
        const supabase = createClient();
        const {
          data: { user },
          error: userError,
        } = await supabase.auth.getUser();
        if (userError) throw userError;

        if (!user) {
          if (active) {
            setAccess({ status: "redirecting" });
            router.replace("/management/manangement-system");
          }
          return;
        }

        const { data: staff, error: staffError } = await supabase
          .from("staff_profiles")
          .select("role, is_active")
          .eq("id", user.id)
          .maybeSingle();
        if (staffError) throw staffError;

        if (!staff || !staff.is_active) {
          if (active) {
            setAccess({ status: "redirecting" });
            router.replace("/management/manangement-system");
          }
          return;
        }

        if (staff.role !== "admin" && staff.role !== "staff") {
          throw new Error("Your staff account has an unsupported role.");
        }

        if (active) {
          setAccess({
            status: "ready",
            supabase,
            userId: user.id,
            role: staff.role,
          });
        }
      } catch (cause) {
        if (active) {
          setAccess({
            status: "error",
            message: getErrorMessage(cause, "Unable to verify staff access."),
          });
        }
      }
    }

    void loadStaffAccess();
    return () => {
      active = false;
    };
  }, [router]);

  if (access.status === "loading") {
    return <p role="status">Checking staff access…</p>;
  }
  if (access.status === "redirecting") {
    return <p role="status">Redirecting to staff sign in…</p>;
  }
  if (access.status === "error") {
    return <p role="alert">{access.message}</p>;
  }

  return (
    <PriceChangeWorkspace
      supabase={access.supabase}
      userId={access.userId}
      role={access.role}
    />
  );
}

function PriceChangeWorkspace({
  supabase,
  userId,
  role,
}: {
  supabase: SupabaseClient;
  userId: string;
  role: StaffRole;
}) {
  const isAdmin = role === "admin";
  const [products, setProducts] = useState<MenuProduct[]>([]);
  const [requests, setRequests] = useState<PriceRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [selectedProduct, setSelectedProduct] = useState<MenuProduct | null>(null);
  const [newPrice, setNewPrice] = useState("");
  const [markAsSale, setMarkAsSale] = useState(false);
  const [cancelSale, setCancelSale] = useState(false);
  const [promotionType, setPromotionType] = useState<PromotionType>("Special Offer");
  const [promotionNote, setPromotionNote] = useState("");
  const [promotionDates, setPromotionDates] = useState(getDefaultPromotionDates);
  const [submitting, setSubmitting] = useState(false);
  const [reviewingRequestId, setReviewingRequestId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const { products: loadedProducts, requests: loadedRequests } =
        await fetchPriceData(supabase);
      setProducts(loadedProducts);
      setRequests(loadedRequests);
    } catch (cause) {
      setError(getErrorMessage(cause, "Unable to load menu prices and requests."));
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  useEffect(() => {
    let active = true;

    void fetchPriceData(supabase)
      .then(({ products: loadedProducts, requests: loadedRequests }) => {
        if (!active) return;
        setProducts(loadedProducts);
        setRequests(loadedRequests);
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(getErrorMessage(cause, "Unable to load menu prices and requests."));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [supabase]);

  const productById = useMemo(
    () => new Map(products.map((product) => [product.id, product])),
    [products]
  );
  const pendingRequests = requests.filter((request) => request.status === "pending");
  const visibleProducts = useMemo(() => {
    const search = query.trim().toLowerCase();
    return products.filter(
      (product) =>
        (filter === "all" || product.status === filter) &&
        (!search ||
          product.name.toLowerCase().includes(search) ||
          (product.category ?? "").toLowerCase().includes(search))
    );
  }, [products, query, filter]);
  const selectedOriginalPrice = selectedProduct
    ? Number(
        selectedProduct.is_on_sale
          ? selectedProduct.regular_price
          : selectedProduct.price
      )
    : 0;
  const selectedCurrentPrice = selectedProduct ? Number(selectedProduct.price) : 0;
  const numericProposedPrice = Number(newPrice);
  const validPromotionPrice =
    newPrice.trim() !== "" &&
    Number.isFinite(numericProposedPrice) &&
    numericProposedPrice >= 0 &&
    numericProposedPrice < selectedOriginalPrice;
  const promotionSavings = validPromotionPrice
    ? selectedOriginalPrice - numericProposedPrice
    : null;
  const promotionDiscount =
    promotionSavings !== null && selectedOriginalPrice > 0
      ? (promotionSavings / selectedOriginalPrice) * 100
      : null;

  const openRequestForm = (product: MenuProduct, asSale = false) => {
    setError(null);
    setSuccess(null);
    setNewPrice("");
    setMarkAsSale(asSale);
    setCancelSale(false);
    setPromotionType(product.promotion_type ?? "Special Offer");
    setPromotionNote(product.promotion_note ?? "");
    const defaultDates = getDefaultPromotionDates();
    setPromotionDates({
      startDate: product.promotion_start_date ?? defaultDates.startDate,
      endDate: product.promotion_end_date ?? defaultDates.endDate,
    });
    setSelectedProduct(product);
  };

  const openCancelSaleForm = (product: MenuProduct) => {
    setError(null);
    setSuccess(null);
    setNewPrice(String(product.regular_price));
    setMarkAsSale(false);
    setCancelSale(true);
    setSelectedProduct(product);
  };

  const submitRequest = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedProduct) return;

    const proposedPrice = cancelSale
      ? Number(selectedProduct.regular_price)
      : Number(newPrice);
    const originalPrice = selectedProduct.is_on_sale
      ? Number(selectedProduct.regular_price)
      : selectedCurrentPrice;
    if (
      !Number.isFinite(proposedPrice) ||
      proposedPrice < 0 ||
      (!cancelSale && proposedPrice === selectedCurrentPrice) ||
      (cancelSale &&
        (!selectedProduct.is_on_sale || proposedPrice <= selectedCurrentPrice)) ||
      (markAsSale && proposedPrice >= originalPrice)
    ) {
      setError(
        cancelSale
          ? "This product does not have an active sale to cancel."
          : markAsSale
          ? "A sale price must be lower than the original price."
          : "Enter a new price that differs from the current price."
      );
      return;
    }

    if (
      markAsSale &&
      (!promotionDates.startDate ||
        !promotionDates.endDate ||
        promotionDates.endDate < promotionDates.startDate)
    ) {
      setError("Enter a valid promotion start and end date.");
      return;
    }

    setSubmitting(true);
    setError(null);
    setSuccess(null);

    try {
      if (isAdmin) {
        const { error: saleError } = await supabase.rpc("admin_set_menu_item_sale", {
          p_menu_item_id: selectedProduct.id,
          p_old_price: selectedCurrentPrice,
          p_sale_price: proposedPrice,
          p_promotion_type: promotionType,
          p_promotion_note: promotionNote.trim() || null,
          p_promotion_start_date: promotionDates.startDate,
          p_promotion_end_date: promotionDates.endDate,
        });
        if (saleError) throw saleError;
      } else if (markAsSale) {
        const { error: requestError } = await supabase.rpc(
          "submit_menu_item_price_request",
          {
            p_menu_item_id: selectedProduct.id,
            p_old_price: selectedCurrentPrice,
            p_requested_price: proposedPrice,
            p_is_sale: true,
            p_promotion_type: promotionType,
            p_promotion_note: promotionNote.trim() || null,
            p_promotion_start_date: promotionDates.startDate,
            p_promotion_end_date: promotionDates.endDate,
          }
        );
        if (requestError) throw requestError;
      } else {
        const { error: requestError } = await supabase.rpc(
          "submit_menu_item_price_request",
          {
            p_menu_item_id: selectedProduct.id,
            p_old_price: selectedCurrentPrice,
            p_requested_price: proposedPrice,
            p_is_sale: markAsSale,
          }
        );
        if (requestError) throw requestError;
      }

      setSelectedProduct(null);
      setNewPrice("");
      setMarkAsSale(false);
      setCancelSale(false);
      setPromotionNote("");
      setSuccess(
        cancelSale
          ? `Sale cancellation for "${selectedProduct.name}" was sent for admin approval.`
          : isAdmin
          ? `Promotion for "${selectedProduct.name}" was created.`
          : markAsSale
            ? `Promotion for "${selectedProduct.name}" was sent for admin approval.`
            : `Price change for "${selectedProduct.name}" was sent for admin approval.`
      );
      await load();
    } catch (cause) {
      setError(getErrorMessage(cause, "Unable to submit the price request."));
    } finally {
      setSubmitting(false);
    }
  };

  const reviewRequest = async (request: PriceRequest, approve: boolean) => {
    setReviewingRequestId(request.id);
    setError(null);
    setSuccess(null);

    try {
      const { error: reviewError } = await supabase.rpc(
        "review_menu_item_price_request",
        {
          p_request_id: request.id,
          p_approve: approve,
        }
      );
      if (reviewError) throw reviewError;

      setSuccess(
        approve
          ? "Price request approved and the menu price was updated."
          : "Price request rejected."
      );
      await load();
    } catch (cause) {
      setError(getErrorMessage(cause, "Unable to review the price request."));
    } finally {
      setReviewingRequestId(null);
    }
  };

  return (
    <section className={styles.page}>
      <p className={styles.eyebrow}>Management</p>
      <h1 className={styles.title}>Sales summary</h1>
      <p className={styles.lead}>
        Review menu products and request price increases, decreases, or sales. Admin approval is required.
      </p>

      {error && <p className={styles.error} role="alert">{error}</p>}
      {success && <p className={styles.success} role="status">{success}</p>}

      {isAdmin && (
        <section className={styles.panel} aria-labelledby="price-requests-title">
          <div className={styles.panelHeading}>
            <div>
              <h2 id="price-requests-title" className={styles.panelTitle}>
                Price requests awaiting approval
              </h2>
              <p className={styles.panelText}>
                Approval immediately applies the requested price and promotion. Promotion dates are saved for reference and do not schedule or end the sale.
              </p>
            </div>
            <span className={styles.count}>{pendingRequests.length} pending</span>
          </div>

          {loading ? (
            <p className={styles.notice} role="status">Loading price requests…</p>
          ) : pendingRequests.length === 0 ? (
            <p className={styles.notice}>There are no price requests awaiting approval.</p>
          ) : (
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Product</th>
                    <th>Old price</th>
                    <th>Requested price</th>
                    <th>Submitted</th>
                    <th>Decision</th>
                  </tr>
                </thead>
                <tbody>
                  {pendingRequests.map((request) => {
                    const product = productById.get(request.menu_item_id);
                    const isSaleCancellation =
                      product?.is_on_sale &&
                      !request.is_sale &&
                      Number(request.requested_price) === Number(product.regular_price);
                    return (
                      <tr key={request.id}>
                        <td>
                          <strong>{product?.name ?? "Menu item"}</strong>
                          {product?.category && (
                            <span className={styles.subtext}>{product.category}</span>
                          )}
                        </td>
                        <td>{formatPrice(request.old_price)}</td>
                        <td className={styles.proposedPrice}>
                          {formatPrice(request.requested_price)}
                          {request.is_sale && (
                            <>
                              <span className={styles.saleStatus}>
                                {request.promotion_type ?? "Sale promotion"}
                              </span>
                              {request.original_price !== null && (
                                <span className={styles.subtext}>
                                  Original: {formatPrice(request.original_price)}
                                </span>
                              )}
                              {request.promotion_start_date && request.promotion_end_date && (
                                <span className={styles.subtext}>
                                  {formatPromotionDate(request.promotion_start_date)} –{" "}
                                  {formatPromotionDate(request.promotion_end_date)}
                                </span>
                              )}
                              {request.promotion_note && (
                                <span className={styles.subtext}>{request.promotion_note}</span>
                              )}
                            </>
                          )}
                          {isSaleCancellation && (
                            <span className={styles.saleStatus}>Disable sale</span>
                          )}
                        </td>
                        <td>{formatDate(request.created_at)}</td>
                        <td>
                          <div className={styles.actions}>
                            <button
                              type="button"
                              className={styles.approveButton}
                              disabled={reviewingRequestId !== null}
                              onClick={() => void reviewRequest(request, true)}
                            >
                              {reviewingRequestId === request.id ? "Saving…" : "Approve"}
                            </button>
                            <button
                              type="button"
                              className={styles.rejectButton}
                              disabled={reviewingRequestId !== null}
                              onClick={() => void reviewRequest(request, false)}
                            >
                              Reject
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      <section className={styles.panel} aria-labelledby="menu-prices-title">
        <div className={styles.panelHeading}>
          <div>
            <h2 id="menu-prices-title" className={styles.panelTitle}>Menu products</h2>
            <p className={styles.panelText}>
              {isAdmin
                ? "Apply sale prices directly, or review staff price and sale requests above."
                : "Select an approved product to request a price change or sale. Admin approval is required."}
            </p>
          </div>
          <span className={styles.count}>
            {visibleProducts.length} of {products.length} products
          </span>
        </div>

        {loading ? (
          <p className={styles.notice} role="status">Loading menu products…</p>
        ) : products.length === 0 ? (
          <p className={styles.notice}>
            No menu products are visible yet. Add products from the Menu section.
          </p>
        ) : (
          <>
            <div className={styles.toolbar}>
              <label className={styles.search}>
                <span className={styles.visuallyHidden}>Search menu products</span>
                <input
                  placeholder="Search products..."
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                />
              </label>
              <div className={styles.filters} role="tablist" aria-label="Filter menu products">
                {(["all", "pending", "approved", "rejected"] as Filter[]).map((value) => (
                  <button
                    key={value}
                    type="button"
                    role="tab"
                    aria-selected={filter === value}
                    className={`${styles.filterButton} ${
                      filter === value ? styles.filterButtonActive : ""
                    }`}
                    onClick={() => setFilter(value)}
                  >
                    {value === "all" ? "All" : STATUS_LABEL[value]}
                    {value === "pending" && pendingRequests.length > 0 && (
                      <span className={styles.filterCount}>{pendingRequests.length}</span>
                    )}
                  </button>
                ))}
              </div>
            </div>

            {visibleProducts.length === 0 ? (
              <p className={styles.notice}>No products match this search or filter.</p>
            ) : (
              <div className={styles.tableWrap}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>Product</th>
                      <th>Category</th>
                      <th>Price</th>
                      <th>Availability</th>
                      <th>Status</th>
                      <th>{isAdmin ? "Sale action" : "Action"}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleProducts.map((product) => {
                      const pendingRequest = requests.find(
                        (request) =>
                          request.menu_item_id === product.id &&
                          request.status === "pending"
                      );
                      const latestOwnRequest = requests.find(
                        (request) =>
                          request.menu_item_id === product.id &&
                          request.requested_by === userId
                      );

                      return (
                        <tr key={product.id}>
                          <td>
                            <div className={styles.product}>
                              <div>
                                {product.status === "approved" &&
                                !isAdmin &&
                                !pendingRequest ? (
                                  <button
                                    type="button"
                                    className={styles.productSelect}
                                    aria-label={`Request a price change or sale for ${product.name}`}
                                    onClick={() => openRequestForm(product)}
                                  >
                                    {product.name}
                                  </button>
                                ) : (
                                  <strong>{product.name}</strong>
                                )}
                                {product.images?.length > 0 && (
                                  <div className={styles.images}>
                                    {product.images.map((path, index) => (
                                      <Image
                                        key={`${path}-${index}`}
                                        src={supabase.storage
                                          .from(IMAGE_BUCKET)
                                          .getPublicUrl(path).data.publicUrl}
                                        alt={`${product.name}, image ${index + 1}`}
                                        width={48}
                                        height={48}
                                        unoptimized
                                      />
                                    ))}
                                  </div>
                                )}
                                {product.note && (
                                  <small className={styles.subtext}>{product.note}</small>
                                )}
                                {product.status === "rejected" && product.rejection_reason && (
                                  <small className={styles.rejectionReason}>
                                    Rejected: {product.rejection_reason}
                                  </small>
                                )}
                              </div>
                            </div>
                          </td>
                          <td>{product.category || "—"}</td>
                          <td className={styles.currentPrice}>
                            {product.is_on_sale ? (
                              <div className={styles.salePrices}>
                                <del>{formatPrice(product.regular_price)}</del>
                                <strong>{formatPrice(product.price)}</strong>
                                <span className={styles.saleStatus}>On sale</span>
                              </div>
                            ) : (
                              formatPrice(product.price)
                            )}
                          </td>
                          <td>
                            {product.status !== "approved" ? (
                              <span className={styles.availabilityOff}>Not live</span>
                            ) : product.is_available ? (
                              <span className={styles.availability}>Available</span>
                            ) : (
                              <span className={styles.availabilityOff}>Disabled</span>
                            )}
                          </td>
                          <td>
                            <span className={`${styles.status} ${styles[`status_${product.status}`]}`}>
                              {STATUS_LABEL[product.status]}
                            </span>
                          </td>
                          <td>
                            {isAdmin ? (
                              pendingRequest ? (
                                <span className={styles.subtext}>Review request above</span>
                              ) : product.status === "approved" ? (
                                <button
                                  type="button"
                                  className={styles.requestButton}
                                  onClick={() => openRequestForm(product, true)}
                                >
                                  {product.is_on_sale ? "Update sale" : "Make sale"}
                                </button>
                              ) : (
                                <span className={styles.subtext}>Available after approval</span>
                              )
                            ) : pendingRequest ? (
                              <span className={`${styles.status} ${styles.status_pending}`}>
                                Awaiting admin
                              </span>
                            ) : product.status === "approved" ? (
                              <div className={styles.actions}>
                                <button
                                  type="button"
                                  className={styles.requestButton}
                                  onClick={() => openRequestForm(product)}
                                >
                                  Change price
                                </button>
                                {product.is_on_sale ? (
                                  <button
                                    type="button"
                                    className={styles.disableSaleButton}
                                    onClick={() => openCancelSaleForm(product)}
                                  >
                                    Disable
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    className={styles.requestButton}
                                    onClick={() => openRequestForm(product, true)}
                                  >
                                    Make sale
                                  </button>
                                )}
                                {latestOwnRequest?.status === "rejected" && (
                                  <span className={styles.subtext}>Previous request rejected</span>
                                )}
                              </div>
                            ) : (
                              <span className={styles.subtext}>Available after approval</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </section>

      {selectedProduct && (
        <div
          className={styles.overlay}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !submitting) {
              setSelectedProduct(null);
            }
          }}
        >
          <form
            className={styles.dialog}
            role="dialog"
            aria-modal="true"
            aria-labelledby="price-request-title"
            onSubmit={submitRequest}
          >
            <div className={styles.dialogHeading}>
              <div>
                <h2 id="price-request-title" className={styles.panelTitle}>
                  {cancelSale
                    ? "Request sale cancellation"
                    : markAsSale
                    ? isAdmin
                      ? "Create promotion"
                      : "Request promotion"
                    : "Request a price change"}
                </h2>
                <p className={styles.panelText}>{selectedProduct.name}</p>
              </div>
              <button
                type="button"
                className={styles.closeButton}
                aria-label="Close"
                disabled={submitting}
                onClick={() => setSelectedProduct(null)}
              >
                ×
              </button>
            </div>

            <div className={styles.priceFields}>
              {cancelSale ? (
                <>
                  <label className={styles.field}>
                    <span>Current sale price (R)</span>
                    <input value={selectedCurrentPrice.toFixed(2)} readOnly />
                  </label>
                  <label className={styles.field}>
                    <span>Price after cancellation (R)</span>
                    <input value={selectedOriginalPrice.toFixed(2)} readOnly />
                  </label>
                </>
              ) : (
                <>
                  <label className={styles.field}>
                    <span>{markAsSale ? "Original price (R)" : "Current price (R)"}</span>
                    <input
                      value={
                        markAsSale
                          ? selectedOriginalPrice.toFixed(2)
                          : selectedCurrentPrice.toFixed(2)
                      }
                      readOnly
                      aria-label={markAsSale ? "Original price" : "Current price"}
                    />
                  </label>
                  <label className={styles.field}>
                    <span>{markAsSale ? "Sale price (R)" : "New proposed price (R)"}</span>
                    <input
                      autoFocus
                      required
                      type="number"
                      min="0"
                      step="0.01"
                      value={newPrice}
                      onChange={(event) => setNewPrice(event.target.value)}
                    />
                  </label>
                </>
              )}
            </div>

            {cancelSale && (
              <p className={styles.notice}>
                The current sale stays active until an admin approves this request. Approval restores the regular price and removes the promotion.
              </p>
            )}

            {markAsSale && !cancelSale && (
              <>
                <div className={styles.priceSummary} aria-live="polite">
                  <div className={styles.summaryRow}>
                    <span>You save</span>
                    <strong>
                      {promotionSavings === null ? "—" : formatPrice(promotionSavings)}
                    </strong>
                  </div>
                  <div className={styles.summaryRow}>
                    <span>Discount</span>
                    <strong>
                      {promotionDiscount === null
                        ? "—"
                        : `${promotionDiscount.toFixed(2)}%`}
                    </strong>
                  </div>
                  <div className={`${styles.summaryRow} ${styles.summaryFinal}`}>
                    <strong>Sale price</strong>
                    <strong>
                      {validPromotionPrice ? formatPrice(numericProposedPrice) : "—"}
                    </strong>
                  </div>
                </div>

                <fieldset className={styles.promotionSection}>
                  <legend>Promotion Details</legend>
                  <label className={styles.field}>
                    <span>Promotion type</span>
                    <select
                      required
                      value={promotionType}
                      onChange={(event) =>
                        setPromotionType(event.target.value as PromotionType)
                      }
                    >
                      {PROMOTION_TYPES.map((type) => (
                        <option key={type} value={type}>
                          {type}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className={styles.field}>
                    <span>Optional note</span>
                    <textarea
                      rows={3}
                      maxLength={500}
                      placeholder="Add any additional information about this promotion."
                      value={promotionNote}
                      onChange={(event) => setPromotionNote(event.target.value)}
                    />
                  </label>
                  <small className={styles.fieldHelp}>
                    Optional: e.g. Available while stocks last.
                  </small>
                </fieldset>

                <fieldset className={styles.promotionSection}>
                  <legend>Promotion Duration</legend>
                  <div className={styles.promotionDates}>
                    <label className={styles.field}>
                      <span>Start date</span>
                      <input
                        required
                        type="date"
                        value={promotionDates.startDate}
                        onChange={(event) =>
                          setPromotionDates((current) => ({
                            ...current,
                            startDate: event.target.value,
                          }))
                        }
                      />
                    </label>
                    <label className={styles.field}>
                      <span>End date</span>
                      <input
                        required
                        type="date"
                        min={promotionDates.startDate}
                        value={promotionDates.endDate}
                        onChange={(event) =>
                          setPromotionDates((current) => ({
                            ...current,
                            endDate: event.target.value,
                          }))
                        }
                      />
                    </label>
                  </div>
                  <p className={styles.notice}>
                    {isAdmin
                      ? "Creating the promotion applies it immediately. Dates are saved for reference and do not schedule or end the sale."
                      : "Admin approval applies the promotion immediately. Dates are saved for reference and do not schedule or end the sale."}
                  </p>
                </fieldset>
              </>
            )}

            {!markAsSale && !cancelSale && !isAdmin && (
              <p className={styles.notice}>
                Admin approval is required for every price change.
              </p>
            )}
            <div className={styles.dialogActions}>
              <button
                type="button"
                className={styles.cancelButton}
                disabled={submitting}
                onClick={() => setSelectedProduct(null)}
              >
                Cancel
              </button>
              <button type="submit" className={styles.requestButton} disabled={submitting}>
                {isAdmin
                  ? submitting
                    ? "Creating…"
                    : "Create Promotion"
                  : submitting
                    ? "Submitting…"
                    : cancelSale
                      ? "Request sale cancellation"
                      : markAsSale
                      ? "Submit promotion for approval"
                      : "Submit price for approval"}
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}
