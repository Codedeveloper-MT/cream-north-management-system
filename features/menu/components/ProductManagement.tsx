"use client";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
  type ReactNode,
} from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import "@/theme/features/menu/components/ProductManagement.css";
import Image from "next/image";

// Change this if your products live in a different table.
const TABLE = "menu_items";
const IMAGE_BUCKET = "menu-item";
const MAX_IMAGES = 3;
const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const IMAGE_EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpeg",
  "image/png": "png",
  "image/webp": "webp",
  "image/jpg": "jpg",
};
const CATEGORY_ICON: Record<string, string> = {
  "Ice cream": "🍦",
  Waffles: "🧇",
  Chicken: "🍗",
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

export type ProductStatus = "pending" | "approved" | "rejected";

export interface Product {
  id: string;
  name: string;
  category: string | null;
  images: string[];
  note: string | null;
  price: number;
  is_available: boolean;
  status: ProductStatus;
  rejection_reason: string | null;
  created_by: string | null;
}

interface Props {
  supabase: SupabaseClient;
  userId: string;
  storeName?: string;
  /** Use this to show a pending count on the sidebar. */
  onPendingCount?: (count: number) => void;
}

type ModalState = { mode: "add" } | { mode: "edit"; item: Product } | null;
type ConfirmationState =
  | { action: "remove" | "resubmit"; item: Product }
  | null;
type Filter = "all" | ProductStatus;

const STATUS_LABEL: Record<ProductStatus, string> = {
  pending: "Pending owner approval",
  approved: "Approved",
  rejected: "Rejected",
};

export default function ProductManagement({
  supabase,
  userId,
  storeName = "Cream North",
  onPendingCount,
}: Props) {
  const [items, setItems] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [modal, setModal] = useState<ModalState>(null);
  const [confirmation, setConfirmation] = useState<ConfirmationState>(null);
  const [confirmationError, setConfirmationError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmingAction, setConfirmingAction] = useState(false);
  const [resubmittingItemId, setResubmittingItemId] = useState<string | null>(null);
  const confirmationDialogRef = useRef<HTMLDialogElement>(null);
  const [form, setForm] = useState({ name: "", category: "", price: "", note: "" });
  const [existingImages, setExistingImages] = useState<string[]>([]);
  const [selectedImages, setSelectedImages] = useState<File[]>([]);

  const load = useCallback(async () => {
    // Row-level security controls which products this staff account can see.
    const { data, error } = await supabase
      .from(TABLE)
      .select("id,name,category,images,note,price,is_available,status,rejection_reason,created_by")
      .order("created_at", { ascending: true });
    if (error) setError(error.message);
    else {
      const rows = (data ?? []) as Product[];
      setItems(rows);
      onPendingCount?.(rows.filter((r) => r.status === "pending").length);
    }
    setLoading(false);
  }, [supabase, onPendingCount]);

  useEffect(() => {
    const timeout = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timeout);
  }, [load]);

  useEffect(() => {
    if (!modal) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setModal(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [modal]);

  useEffect(() => {
    const dialog = confirmationDialogRef.current;
    if (!dialog) return;

    if (confirmation && !dialog.open) dialog.showModal();
    if (!confirmation && dialog.open) dialog.close();
  }, [confirmation]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter(
      (i) =>
        (filter === "all" || i.status === filter) &&
        (!q || i.name.toLowerCase().includes(q) || (i.category ?? "").toLowerCase().includes(q))
    );
  }, [items, query, filter]);

  const pendingCount = items.filter((i) => i.status === "pending").length;
  const categories = useMemo(
    () =>
      Array.from(
        new Set(
          items
            .map((item) => item.category?.trim())
            .filter((category): category is string => Boolean(category))
        )
      ).sort((a, b) => a.localeCompare(b)),
    [items]
  );

  const openAdd = () => {
    setError(null);
    setSuccessMessage(null);
    setForm({ name: "", category: "", price: "", note: "" });
    setExistingImages([]);
    setSelectedImages([]);
    setModal({ mode: "add" });
  };

  const openEdit = (item: Product) => {
    setError(null);
    setSuccessMessage(null);
    setForm({
      name: item.name,
      category: item.category ?? "",
      price: String(item.price),
      note: item.note ?? "",
    });
    setExistingImages(item.images ?? []);
    setSelectedImages([]);
    setModal({ mode: "edit", item });
  };

  const handleImageSelection = (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.currentTarget.files ?? []);
    event.currentTarget.value = "";
    if (files.length === 0) return;

    if (existingImages.length + selectedImages.length + files.length > MAX_IMAGES) {
      setError(`Choose no more than ${MAX_IMAGES} images.`);
      return;
    }

    const invalidFile = files.find(
      (file) =>
        !Object.prototype.hasOwnProperty.call(IMAGE_EXTENSIONS, file.type) ||
        file.size > MAX_IMAGE_SIZE
    );
    if (invalidFile) {
      setError("Use JPEG, PNG, or WebP images no larger than 5 MB each.");
      return;
    }

    setError(null);
    setSelectedImages((current) => [...current, ...files]);
  };

  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (!modal) return;

    const imageCount = existingImages.length + selectedImages.length;
    if (imageCount < 1 || imageCount > MAX_IMAGES) {
      setError(`Add between 1 and ${MAX_IMAGES} product images.`);
      return;
    }

    const fields = {
      name: form.name.trim(),
      category: form.category.trim(),
      price: Number(form.price),
      note: form.note.trim() || null,
    };

    if (!fields.category) {
      setError("Enter a category.");
      return;
    }

    setSaving(true);
    setError(null);
    setSuccessMessage(null);
    const uploadedImagePaths: string[] = [];

    try {
      for (const file of selectedImages) {
        const extension = IMAGE_EXTENSIONS[file.type];
        if (!extension) throw new Error("Use JPEG, PNG, or WebP product images.");

        const path = `${userId}/${crypto.randomUUID()}.${extension}`;
        const { error: uploadError } = await supabase.storage
          .from(IMAGE_BUCKET)
          .upload(path, file, {
            cacheControl: "3600",
            contentType: file.type,
            upsert: false,
          });
        if (uploadError) throw uploadError;
        uploadedImagePaths.push(path);
      }

      const fieldsWithImages = {
        ...fields,
        images: [...existingImages, ...uploadedImagePaths],
      };
      const { error: saveError } =
        modal.mode === "add"
          ? await supabase.from(TABLE).insert({
              ...fieldsWithImages,
              created_by: userId,
              status: "pending",
            })
          : await supabase
              .from(TABLE)
              .update(
                {
                  ...fieldsWithImages,
                  status: "pending",
                  rejection_reason: null,
                }
              )
              .eq("id", modal.item.id);

      if (saveError) throw saveError;
    } catch (cause) {
      let message = getErrorMessage(cause, "Unable to save the product. Try again.");
      if (uploadedImagePaths.length > 0) {
        try {
          const { error: cleanupError } = await supabase.storage
            .from(IMAGE_BUCKET)
            .remove(uploadedImagePaths);
          if (cleanupError) {
            message += ` Uploaded images could not be cleaned up: ${cleanupError.message}`;
          }
        } catch (cleanupCause) {
          message += ` Uploaded images could not be cleaned up: ${getErrorMessage(
            cleanupCause,
            "Unknown storage error."
          )}`;
        }
      }
      setError(message);
      return;
    } finally {
      setSaving(false);
    }

    const removedImagePaths =
      modal.mode === "edit"
        ? (modal.item.images ?? []).filter((path) => !existingImages.includes(path))
        : [];
    if (removedImagePaths.length > 0) {
      try {
        const { error: removeError } = await supabase.storage
          .from(IMAGE_BUCKET)
          .remove(removedImagePaths);
        if (removeError) {
          setError(`Product saved, but an image could not be removed: ${removeError.message}`);
        }
      } catch (cause) {
        setError(
          `Product saved, but an image could not be removed: ${getErrorMessage(
            cause,
            "Unknown storage error."
          )}`
        );
      }
    }

    setModal(null);
    setExistingImages([]);
    setSelectedImages([]);
    setFilter("pending");
    setQuery("");
    setSuccessMessage(
      modal.mode === "add"
        ? `"${fields.name}" was saved with Pending owner approval status.`
        : `"${fields.name}" was saved with Pending owner approval status and resubmitted.`
    );
    await load();
  };

  const withdraw = (item: Product) => {
    setConfirmationError(null);
    setConfirmation({ action: "remove", item });
  };

  const requestOwnerApproval = (item: Product) => {
    setConfirmationError(null);
    setConfirmation({ action: "resubmit", item });
  };

  const confirmAction = async () => {
    if (!confirmation || confirmingAction) return;

    const { action, item } = confirmation;
    setConfirmingAction(true);
    setConfirmationError(null);
    setError(null);
    setSuccessMessage(null);
    try {
      if (action === "remove") {
        const { error: removeError } = await supabase
          .from(TABLE)
          .delete()
          .eq("id", item.id);
        if (removeError) throw removeError;

        setItems((current) => current.filter((product) => product.id !== item.id));
        setConfirmation(null);
        setSuccessMessage(`"${item.name}" was removed.`);
      } else {
        setResubmittingItemId(item.id);
        const { error: requestError } = await supabase.rpc(
          "resubmit_own_menu_item_for_approval",
          { p_menu_item_id: item.id }
        );
        if (requestError) throw requestError;

        setConfirmation(null);
        setFilter("pending");
        setQuery("");
        setSuccessMessage(
          `"${item.name}" is pending owner approval and has been removed from the live menu.`
        );
      }
      await load();
    } catch (cause) {
      setConfirmationError(
        getErrorMessage(
          cause,
          action === "remove"
            ? "Unable to remove this product."
            : "Unable to send this product for owner approval."
        )
      );
    } finally {
      setConfirmingAction(false);
      setResubmittingItemId(null);
    }
  };

  const renderActions = (item: Product): ReactNode => {
    const own = item.created_by === userId;

    if (own && item.status === "pending") {
      return (
        <button
          className="pm-link pm-link--no"
          onClick={() => withdraw(item)}
        >
          Remove
        </button>
      );
    }
    if (own && item.status === "rejected") {
      return (
        <>
          <button className="pm-link" onClick={() => openEdit(item)}>Edit</button>
          <button className="pm-link pm-link--no" onClick={() => withdraw(item)}>Remove</button>
        </>
      );
    }
    if (own && item.status === "approved") {
      return (
        <button
          className="pm-link"
          disabled={resubmittingItemId !== null}
          onClick={() => requestOwnerApproval(item)}
        >
          {resubmittingItemId === item.id ? "Submitting…" : "Send for approval"}
        </button>
      );
    }
    return <span className="pm-dash">—</span>;
  };

  return (
    <>
      <section className="pm">
        <header className="pm-head">
          <div>
            <h1>Product management</h1>
            <p>
              {`Add items to the ${storeName} menu. They go live once the owner approves them.`}
            </p>
          </div>
          <button className="pm-add" onClick={openAdd}>+ Add product</button>
        </header>

        {error && <div className="pm-error" role="alert">{error}</div>}
        {successMessage && (
          <div className="pm-success" role="status" aria-live="polite">
            {successMessage}
          </div>
        )}

        <div className="pm-card">
          <div className="pm-toolbar">
            <label className="pm-search">
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                <circle cx="11" cy="11" r="6" />
                <path d="M16 16l4 4" />
              </svg>
              <input
                placeholder="Search products..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>

            <div className="pm-filters" role="tablist" aria-label="Filter by status">
              {(["all", "pending", "approved", "rejected"] as Filter[]).map((f) => (
                <button
                  key={f}
                  role="tab"
                  aria-selected={filter === f}
                  className={`pm-chip${filter === f ? " is-on" : ""}`}
                  onClick={() => setFilter(f)}
                >
                  {f === "all" ? "All" : STATUS_LABEL[f]}
                  {f === "pending" && pendingCount > 0 && (
                    <span className="pm-dot">{pendingCount}</span>
                  )}
                </button>
              ))}
            </div>

            <span className="pm-total">{visible.length} PRODUCTS</span>
          </div>

          <div className="pm-scroll">
            <table className="pm-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Category</th>
                  <th>Price</th>
                  <th>Availability</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {loading && (
                  <tr><td colSpan={6} className="pm-empty">Loading…</td></tr>
                )}
                {!loading && visible.length === 0 && (
                  <tr><td colSpan={6} className="pm-empty">No products found.</td></tr>
                )}
                {visible.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <div className="pm-product">
                        <span className="pm-tile">{CATEGORY_ICON[item.category ?? ""] ?? "🍽️"}</span>
                        <div>
                          <strong>{item.name}</strong>
                          {item.images?.length > 0 && (
                            <div className="pm-product-images">
                              {item.images.map((path, index) => (
                                <Image
                                  key={`${path}-${index}`}
                                  src={supabase.storage.from(IMAGE_BUCKET).getPublicUrl(path).data.publicUrl}
                                  alt={`${item.name}, image ${index + 1}`}
                                  width={48}
                                  height={48}
                                  unoptimized
                                />
                              ))}
                            </div>
                          )}
                          {item.note && <small className="pm-note">{item.note}</small>}
                          {item.status === "rejected" && item.rejection_reason && (
                            <small className="pm-reason">Rejected: {item.rejection_reason}</small>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className={`pm-cat pm-cat--${(item.category ?? "").toLowerCase().replace(/\s+/g, "-")}`}>
                      {item.category ?? "—"}
                    </td>
                    <td className="pm-price">R {item.price.toFixed(2)}</td>
                    <td>
                      {item.status !== "approved" ? (
                        <span className="pm-avail pm-avail--off">Not live</span>
                      ) : item.is_available ? (
                        <span className="pm-avail">Available</span>
                      ) : (
                        <span className="pm-avail pm-avail--off">Disabled</span>
                      )}
                    </td>
                    <td>
                      <span className={`pm-status pm-status--${item.status}`}>
                        {STATUS_LABEL[item.status]}
                      </span>
                    </td>
                    <td>
                      <div className="pm-actions">{renderActions(item)}</div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {modal && (
        <div className="pm-overlay" onMouseDown={(e) => e.target === e.currentTarget && setModal(null)}>
          <form className="pm-modal" role="dialog" aria-modal="true" aria-labelledby="pm-modal-title" onSubmit={save}>
            <div className="pm-modal-head">
              <div>
                <h2 id="pm-modal-title">{modal.mode === "add" ? "Add a product" : "Edit product"}</h2>
                <p>
                  {modal.mode === "add"
                    ? `Add an item to your ${storeName} menu.`
                    : "Saving sends this item back for approval."}
                </p>
              </div>
              <button type="button" className="pm-close" aria-label="Close" onClick={() => setModal(null)}>
                ✕
              </button>
            </div>

            <label className="pm-field">
              <span>Product name</span>
              <input
                required
                autoFocus
                placeholder="e.g. Chocolate waffle"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </label>

            <label className="pm-field">
              <span>Category</span>
              <input
                required
                list="pm-categories"
                placeholder={categories.length ? "Choose or enter a category" : "Enter a category"}
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
              />
              <datalist id="pm-categories">
                {categories.map((category) => (
                  <option key={category} value={category} />
                ))}
              </datalist>
            </label>

            <label className="pm-field">
              <span>Price (ZAR)</span>
              <input
                required
                type="number"
                min="0"
                step="0.01"
                placeholder="00.00"
                value={form.price}
                onChange={(e) => setForm({ ...form, price: e.target.value })}
              />
            </label>

            <label className="pm-field">
              <span>Optional note</span>
              <textarea
                rows={3}
                placeholder="Add any useful details"
                value={form.note}
                onChange={(e) => setForm({ ...form, note: e.target.value })}
              />
            </label>

            <label className="pm-field">
              <span>Product images (1–3)</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                disabled={existingImages.length + selectedImages.length >= MAX_IMAGES}
                onChange={handleImageSelection}
              />
              <small>JPEG, PNG, or WebP; up to 5 MB per image.</small>
            </label>
            {(existingImages.length > 0 || selectedImages.length > 0) && (
              <ul className="pm-image-list">
                {existingImages.map((path, index) => (
                  <li key={path}>
                    <span>Saved image {index + 1}: {path.split("/").pop()}</span>
                    <button
                      type="button"
                      className="pm-link pm-link--no"
                      onClick={() =>
                        setExistingImages((current) =>
                          current.filter((imagePath) => imagePath !== path)
                        )
                      }
                    >
                      Remove
                    </button>
                  </li>
                ))}
                {selectedImages.map((file, index) => (
                  <li key={`${file.name}-${file.lastModified}-${index}`}>
                    <span>{file.name}</span>
                    <button
                      type="button"
                      className="pm-link pm-link--no"
                      onClick={() =>
                        setSelectedImages((current) =>
                          current.filter((_, fileIndex) => fileIndex !== index)
                        )
                      }
                    >
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
            )}

            <div className="pm-modal-actions">
              <button type="button" className="pm-cancel" onClick={() => setModal(null)}>Cancel</button>
              <button type="submit" className="pm-save" disabled={saving}>
                {saving ? "Saving…" : modal.mode === "add" ? "Submit for approval" : "Resubmit for approval"}
              </button>
            </div>
          </form>
        </div>
      )}

      {confirmation && (
        <dialog
          ref={confirmationDialogRef}
          className="pm-confirm"
          aria-labelledby="pm-confirm-title"
          aria-describedby="pm-confirm-message"
          onClose={() => {
            setConfirmation(null);
            setConfirmationError(null);
          }}
          onCancel={(event) => {
            if (confirmingAction) event.preventDefault();
          }}
          onClick={(event) => {
            if (event.target === event.currentTarget && !confirmingAction) {
              setConfirmation(null);
            }
          }}
        >
          <div className="pm-confirm-content">
            <p className="pm-confirm-eyebrow">
              {confirmation.action === "remove" ? "Remove product" : "Owner approval"}
            </p>
            <h2 id="pm-confirm-title">
              {confirmation.action === "remove"
                ? "Remove this product?"
                : "Send this product for approval?"}
            </h2>
            <p id="pm-confirm-message">
              {confirmation.action === "remove"
                ? `Remove "${confirmation.item.name}"? This cannot be undone.`
                : `Send "${confirmation.item.name}" back to the owner for approval? It will be hidden from customers until approved.`}
            </p>
            {confirmationError && (
              <p className="pm-confirm-error" role="alert" aria-live="assertive">
                {confirmationError}
              </p>
            )}
            <div className="pm-confirm-actions">
              <button
                type="button"
                className="pm-confirm-cancel"
                disabled={confirmingAction}
                onClick={() => setConfirmation(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                autoFocus
                className={`pm-confirm-submit ${
                  confirmation.action === "remove" ? "pm-confirm-submit--danger" : ""
                }`}
                disabled={confirmingAction}
                onClick={() => void confirmAction()}
              >
                {confirmingAction
                  ? confirmation.action === "remove"
                    ? "Removing…"
                    : "Sending…"
                  : confirmation.action === "remove"
                    ? "Remove product"
                    : "Send for approval"}
              </button>
            </div>
          </div>
        </dialog>
      )}
    </>
  );
}