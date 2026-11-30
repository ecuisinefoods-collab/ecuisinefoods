"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowDown, ArrowLeft, ArrowUp, ChevronDown, ChevronUp, ExternalLink, Eye, EyeOff, ImagePlus, LoaderCircle, Package, Pencil, Plus, Save, Search, Trash2, X } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { BrandLogoUploader } from "@/components/brand-logo-uploader";

type Category = { id: string; name: string; slug: string };
type Variant = { id: string; product_id: string; pack_size: string; price: number; sale_price: number | null; sale_starts_at: string | null; sale_ends_at: string | null; stock_quantity: number };
type GalleryImage = { id: string; url: string; storage_path: string; alt_text: string };
type Product = { id: string; name: string; slug: string; category: string; short_description: string | null; description: string | null; ingredients: string | null; highlights: string[] | null; usage_instructions: string | null; storage_instructions: string | null; allergy_info: string | null; nutrition_info: unknown; image_url: string | null; gallery_images: GalleryImage[] | null; is_featured: boolean; is_active: boolean; product_variants: Variant[] };
type ProductDraft = { name: string; slug: string; category: string; short_description: string; description: string; ingredients: string; highlights: string; usage_instructions: string; storage_instructions: string; allergy_info: string; nutrition_info: string; image_url: string; is_featured: boolean; is_active: boolean };
type VariantDraft = { pack_size: string; price: string; availability: "available" | "out_of_stock"; discount_percent: string; sale_starts_at: string; sale_ends_at: string };
const blankProduct: ProductDraft = { name: "", slug: "", category: "Tom Brown / Cereal", short_description: "", description: "", ingredients: "", highlights: "", usage_instructions: "", storage_instructions: "", allergy_info: "", nutrition_info: "", image_url: "", is_featured: false, is_active: true };
const blankVariant: VariantDraft = { pack_size: "", price: "", availability: "available", discount_percent: "", sale_starts_at: "", sale_ends_at: "" };
const toLocalDateTime = (value: string | null) => { if (!value) return ""; const date = new Date(value); date.setMinutes(date.getMinutes() - date.getTimezoneOffset()); return date.toISOString().slice(0,16); };
const toIsoDateTime = (value: string) => value ? new Date(value).toISOString() : null;
const slugify = (value: string) => value.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const money = (value: number) => "₦" + Number(value || 0).toLocaleString("en-NG");

export default function ProductsAdminPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [categoryName, setCategoryName] = useState("");
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(null);
  const [categorySaving, setCategorySaving] = useState(false);
  const [deleteCategoryId, setDeleteCategoryId] = useState<string | null>(null);
  const [replacementCategoryId, setReplacementCategoryId] = useState("");
  const [draft, setDraft] = useState<ProductDraft>(blankProduct);
  const [newProductVariants, setNewProductVariants] = useState<VariantDraft[]>([{ ...blankVariant, pack_size: "500 g" }]);
  const [variantDrafts, setVariantDrafts] = useState<Record<string, VariantDraft>>({});
  const [editing, setEditing] = useState<string | null>(null);
  const [editingVariants, setEditingVariants] = useState<Record<string, string>>({});
  const [authorized, setAuthorized] = useState(false);
  const [role, setRole] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [uploadingImage, setUploadingImage] = useState(false);
  const [galleryUploading, setGalleryUploading] = useState<Record<string, boolean>>({});
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "published" | "paused">("all");
  const [mobileView, setMobileView] = useState<"catalogue" | "editor" | "categories" | "brand">("catalogue");
  const [expandedProductId, setExpandedProductId] = useState<string | null>(null);
  const filteredProducts = products.filter(product => {
    const term = searchTerm.trim().toLowerCase();
    const matchesSearch = !term || [product.name, product.category, product.slug].some(value => value.toLowerCase().includes(term));
    const matchesStatus = statusFilter === "all" || (statusFilter === "published" ? product.is_active : !product.is_active);
    return matchesSearch && matchesStatus;
  });

  const load = useCallback(async () => {
    if (!supabase) { setError("Database connection is not configured."); setLoading(false); return; }
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setError("Please sign in through the admin dashboard."); setLoading(false); return; }
    const { data: profile, error: profileError } = await supabase.from("admin_profiles").select("role,is_active").eq("user_id", user.id).maybeSingle();
    if (profileError || !profile?.is_active || !["owner", "store_manager"].includes(profile.role)) {
      setError("Only the owner or an authorised store manager can manage products."); setLoading(false); return;
    }
    setAuthorized(true);
    setRole(profile.role);
    const [{ data, error: queryError }, { data: categoryRows, error: categoryError }] = await Promise.all([
      supabase.from("products").select("id,name,slug,category,short_description,description,ingredients,highlights,usage_instructions,storage_instructions,allergy_info,nutrition_info,image_url,gallery_images,is_featured,is_active,product_variants(id,product_id,pack_size,price,sale_price,sale_starts_at,sale_ends_at,stock_quantity)").order("created_at", { ascending: false }),
      supabase.from("product_categories").select("id,name,slug").order("name", { ascending: true }),
    ]);
    if (queryError) setError(queryError.message);
    else setProducts((data ?? []) as Product[]);
    if (categoryError) setError(categoryError.message);
    else setCategories((categoryRows ?? []) as Category[]);
    setLoading(false);
  }, []);

  useEffect(() => { void load(); }, [load]);

  const saveCategory = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!supabase || !authorized || !categoryName.trim()) return;
    const name = categoryName.trim();
    const slug = slugify(name);
    if (!slug) { setError("Enter a valid category name."); return; }
    setCategorySaving(true); setError(""); setMessage("");
    const duplicate = categories.find(item => item.name.toLowerCase() === name.toLowerCase() && item.id !== editingCategoryId);
    if (duplicate) { setError("A category with this name already exists."); setCategorySaving(false); return; }
    if (editingCategoryId) {
      const previous = categories.find(item => item.id === editingCategoryId);
      if (!previous) { setError("Category not found. Refresh and try again."); setCategorySaving(false); return; }
      const { error: productUpdateError } = await supabase.from("products").update({ category: name, updated_at: new Date().toISOString() }).eq("category", previous.name);
      if (productUpdateError) { setError(productUpdateError.message); setCategorySaving(false); return; }
      const { error: categoryUpdateError } = await supabase.from("product_categories").update({ name, slug }).eq("id", editingCategoryId);
      if (categoryUpdateError) {
        await supabase.from("products").update({ category: previous.name, updated_at: new Date().toISOString() }).eq("category", name);
        setError(categoryUpdateError.message);
      } else {
        setMessage("Category renamed and linked products updated.");
        setEditingCategoryId(null); setCategoryName(""); await load();
      }
    } else {
      const { error: insertError } = await supabase.from("product_categories").insert({ name, slug });
      if (insertError) setError(insertError.message);
      else { setMessage("Product category added."); setCategoryName(""); await load(); }
    }
    setCategorySaving(false);
  };

  const beginDeleteCategory = (category: Category) => {
    if (role !== "owner") return;
    setDeleteCategoryId(category.id);
    setReplacementCategoryId(categories.find(item => item.id !== category.id)?.id ?? "");
    setError(""); setMessage("");
  };

  const confirmDeleteCategory = async (category: Category) => {
    if (!supabase || role !== "owner") return;
    const assigned = products.filter(product => product.category === category.name);
    const destination = categories.find(item => item.id === replacementCategoryId && item.id !== category.id);
    if (assigned.length && !destination) { setError("Choose another category for the products before deleting this category."); return; }
    const prompt = assigned.length
      ? "Delete “" + category.name + "” and move its " + assigned.length + " product(s) to “" + destination?.name + "”? The products and their pages will be kept."
      : "Delete the “" + category.name + "” category? This cannot be undone.";
    if (!window.confirm(prompt)) return;
    setCategorySaving(true); setError("");
    if (assigned.length && destination) {
      const { error: moveError } = await supabase.from("products").update({ category: destination.name, updated_at: new Date().toISOString() }).eq("category", category.name);
      if (moveError) { setError("The products could not be reassigned, so the category was not deleted: " + moveError.message); setCategorySaving(false); return; }
    }
    const { error: deleteError } = await supabase.from("product_categories").delete().eq("id", category.id);
    if (deleteError) {
      if (assigned.length && destination) await supabase.from("products").update({ category: category.name, updated_at: new Date().toISOString() }).eq("category", destination.name);
      setError("The category could not be deleted. " + deleteError.message);
    } else {
      setMessage(assigned.length ? "Category deleted. " + assigned.length + " product(s) were moved to “" + destination?.name + "”." : "Category deleted.");
      if (editingCategoryId === category.id) { setEditingCategoryId(null); setCategoryName(""); }
      setDeleteCategoryId(null); setReplacementCategoryId(""); await load();
    }
    setCategorySaving(false);
  };

  const startEdit = (product: Product) => {
    setEditing(product.id);
    setDraft({ name: product.name, slug: product.slug, category: product.category, short_description: product.short_description ?? "", description: product.description ?? "", ingredients: product.ingredients ?? "", highlights: (product.highlights ?? []).join("\n"), usage_instructions: product.usage_instructions ?? "", storage_instructions: product.storage_instructions ?? "", allergy_info: product.allergy_info ?? "", nutrition_info: product.nutrition_info ? JSON.stringify(product.nutrition_info, null, 2) : "", image_url: product.image_url ?? "", is_featured: product.is_featured, is_active: product.is_active });
    setMessage(""); setError("");
    setMobileView("editor");
    setExpandedProductId(null);
  };
  const uploadProductImage = async (file?: File) => {
    if (!supabase || !file) return;
    if (!file.type.startsWith("image/") || file.size > 5 * 1024 * 1024) { setError("Choose an image under 5 MB."); return; }
    setUploadingImage(true); setError("");
    const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
    const path = `products/${crypto.randomUUID()}.${ext}`;
    const { error: uploadError } = await supabase.storage.from("product-images").upload(path, file, { cacheControl: "3600", upsert: false, contentType: file.type });
    if (uploadError) setError(uploadError.message);
    else { const { data } = supabase.storage.from("product-images").getPublicUrl(path); setDraft(current => ({ ...current, image_url: data.publicUrl })); setMessage("Image uploaded. Save the product to publish it."); }
    setUploadingImage(false);
  };

  const galleryFor = (product: Product): GalleryImage[] =>
    Array.isArray(product.gallery_images)
      ? product.gallery_images.filter(image => image && typeof image.url === "string" && typeof image.storage_path === "string")
      : [];

  const uploadProductGalleryImages = async (productId: string, fileList: FileList | null) => {
    if (!supabase || !authorized || !fileList?.length) return;
    const files = Array.from(fileList);
    const invalidFile = files.find(file =>
      !["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 5 * 1024 * 1024
    );
    if (invalidFile) {
      setError("Gallery images must be JPEG, PNG or WebP files, each no larger than 5 MB.");
      return;
    }
    const product = products.find(item => item.id === productId);
    if (!product) {
      setError("Refresh the catalogue and try again.");
      return;
    }

    setGalleryUploading(current => ({ ...current, [productId]: true }));
    setError("");
    setMessage("");
    const existing = galleryFor(product);
    const uploaded: GalleryImage[] = [];
    let uploadFailure = "";

    for (const file of files) {
      const id = crypto.randomUUID();
      const extension = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
      const storagePath = `products/${productId}/gallery/${id}.${extension}`;
      const { error: uploadError } = await supabase.storage
        .from("product-images")
        .upload(storagePath, file, {
          cacheControl: "31536000",
          upsert: false,
          contentType: file.type,
        });
      if (uploadError) {
        uploadFailure = uploadError.message;
        break;
      }
      const { data } = supabase.storage.from("product-images").getPublicUrl(storagePath);
      uploaded.push({
        id,
        url: data.publicUrl,
        storage_path: storagePath,
        alt_text: `${product.name} — product image ${existing.length + uploaded.length + 1}`,
      });
    }

    if (uploaded.length) {
      const { error: saveError } = await supabase
        .from("products")
        .update({ gallery_images: [...existing, ...uploaded], updated_at: new Date().toISOString() })
        .eq("id", productId)
        .select("id")
        .single();
      if (saveError) {
        const { error: cleanupError } = await supabase.storage
          .from("product-images")
          .remove(uploaded.map(image => image.storage_path));
        setError(
          cleanupError
            ? "The gallery could not be saved, and uploaded files need cleanup: " + saveError.message
            : "The gallery could not be saved. The temporary uploads were removed: " + saveError.message
        );
      } else {
        setMessage(uploaded.length + " additional image" + (uploaded.length === 1 ? "" : "s") + " added to " + product.name + ".");
        await load();
      }
    }
    if (uploadFailure) setError(uploadFailure);
    setGalleryUploading(current => ({ ...current, [productId]: false }));
  };

  const reorderGalleryImage = async (product: Product, index: number, direction: -1 | 1) => {
    if (!supabase || !authorized) return;
    const images = galleryFor(product);
    const target = index + direction;
    if (target < 0 || target >= images.length) return;
    const next = [...images];
    [next[index], next[target]] = [next[target], next[index]];
    const { error: updateError } = await supabase
      .from("products")
      .update({ gallery_images: next, updated_at: new Date().toISOString() })
      .eq("id", product.id);
    if (updateError) setError(updateError.message);
    else {
      setMessage("Product gallery order updated.");
      await load();
    }
  };

  const saveGalleryAltText = async (product: Product, image: GalleryImage, value: string) => {
    if (!supabase || !authorized) return;
    const altText = value.trim() || product.name;
    if (altText === image.alt_text) return;
    const next = galleryFor(product).map(item =>
      item.id === image.id ? { ...item, alt_text: altText } : item
    );
    const { error: updateError } = await supabase
      .from("products")
      .update({ gallery_images: next, updated_at: new Date().toISOString() })
      .eq("id", product.id);
    if (updateError) setError(updateError.message);
    else {
      setMessage("Image description updated.");
      await load();
    }
  };

  const removeGalleryImage = async (product: Product, image: GalleryImage) => {
    if (!supabase || !authorized) return;
    if (!window.confirm("Remove this image from the product gallery?")) return;
    const next = galleryFor(product).filter(item => item.id !== image.id);
    const { error: updateError } = await supabase
      .from("products")
      .update({ gallery_images: next, updated_at: new Date().toISOString() })
      .eq("id", product.id);
    if (updateError) {
      setError(updateError.message);
      return;
    }
    const { error: removeError } = await supabase.storage.from("product-images").remove([image.storage_path]);
    if (removeError) setError("The image was removed from the gallery, but its stored file could not be deleted: " + removeError.message);
    else setMessage("Image removed from the product gallery.");
    await load();
  };

  const updateNewProductVariant = (index: number, patch: Partial<VariantDraft>) => {
    setNewProductVariants(current => current.map((variant, row) => row === index ? { ...variant, ...patch } : variant));
  };
  const addNewProductVariant = () => {
    setNewProductVariants(current => [...current, { ...blankVariant }]);
  };
  const removeNewProductVariant = (index: number) => {
    setNewProductVariants(current => current.length > 1 ? current.filter((_, row) => row !== index) : current);
  };

  const saveProduct = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!supabase || !authorized) return;
    setSaving(true); setError(""); setMessage("");
    let nutritionInfo: unknown = null;
    if (draft.nutrition_info.trim()) {
      try {
        nutritionInfo = JSON.parse(draft.nutrition_info);
        if (!nutritionInfo || typeof nutritionInfo !== "object" || Array.isArray(nutritionInfo)) throw new Error("Nutrition information must be an object.");
      } catch {
        setError('Nutrition information must be valid JSON, for example: {"energy":"120 kcal","protein":"5 g"}.');
        setSaving(false);
        return;
      }
    }
    const payload = { name: draft.name.trim(), slug: slugify(draft.slug || draft.name), category: draft.category.trim(), short_description: draft.short_description.trim() || null, description: draft.description.trim() || null, ingredients: draft.ingredients.trim() || null, highlights: draft.highlights.split("\n").map(item => item.trim()).filter(Boolean), usage_instructions: draft.usage_instructions.trim() || null, storage_instructions: draft.storage_instructions.trim() || null, allergy_info: draft.allergy_info.trim() || null, nutrition_info: nutritionInfo, image_url: draft.image_url.trim() || null, is_featured: draft.is_featured, is_active: draft.is_active, updated_at: new Date().toISOString() };
    if (!editing) {
      if (!newProductVariants.length) {
        setError("Add at least one pack size to this product.");
        setSaving(false);
        return;
      }
      const seenPackSizes = new Set<string>();
      for (const [index, variant] of newProductVariants.entries()) {
        const packSize = variant.pack_size.trim();
        const price = Number(variant.price);
        const discount = variant.discount_percent.trim() ? Number(variant.discount_percent) : 0;
        const key = packSize.toLowerCase();
        if (!packSize) {
          setError("Enter a pack size for row " + (index + 1) + ".");
          setSaving(false);
          return;
        }
        if (seenPackSizes.has(key)) {
          setError("Each pack size must be unique. Check the repeated “" + packSize + "” size.");
          setSaving(false);
          return;
        }
        seenPackSizes.add(key);
        if (!Number.isFinite(price) || price <= 0) {
          setError("Enter a valid price for " + packSize + ".");
          setSaving(false);
          return;
        }
        if (!Number.isFinite(discount) || discount < 0 || discount >= 100) {
          setError("Enter a discount between 0 and 99 percent for " + packSize + ".");
          setSaving(false);
          return;
        }
        const startsAt = discount > 0 && variant.sale_starts_at ? new Date(variant.sale_starts_at) : null;
        const endsAt = discount > 0 && variant.sale_ends_at ? new Date(variant.sale_ends_at) : null;
        if (startsAt && endsAt && startsAt >= endsAt) {
          setError("The discount end date for " + packSize + " must be after its start date.");
          setSaving(false);
          return;
        }
      }
    }
    const result = editing
      ? await supabase.from("products").update(payload).eq("id", editing).select("id").single()
      : await supabase.from("products").insert(payload).select("id").single();
    if (result.error) setError(result.error.message);
    else if (!editing && result.data?.id) {
      const variantsToSave = newProductVariants.map(variant => {
        const price = Number(variant.price);
        const discount = variant.discount_percent.trim() ? Number(variant.discount_percent) : 0;
        return {
          product_id: result.data.id,
          pack_size: variant.pack_size.trim(),
          price,
          sale_price: discount > 0 ? Number((price * (1 - discount / 100)).toFixed(2)) : null,
          sale_starts_at: discount > 0 ? toIsoDateTime(variant.sale_starts_at) : null,
          sale_ends_at: discount > 0 ? toIsoDateTime(variant.sale_ends_at) : null,
          stock_quantity: variant.availability === "available" ? 1 : 0,
        };
      });
      const { error: variantError } = await supabase.from("product_variants").insert(variantsToSave);
      if (variantError) {
        setError("The product was created, but its pack sizes could not be saved. Open this product card below to add them: " + variantError.message);
        setMobileView("catalogue");
        await load();
      } else {
        setMessage("Product created with " + variantsToSave.length + " pack size" + (variantsToSave.length === 1 ? "" : "s") + ". All sizes are saved under this one product.");
        setMobileView("catalogue");
        setDraft(blankProduct);
        setNewProductVariants([{ ...blankVariant, pack_size: "500 g" }]);
        await load();
      }
    } else {
      setMessage("Product details updated. Manage all its pack sizes together on this product card.");
      setMobileView("catalogue");
      setDraft(blankProduct);
      setEditing(null);
      await load();
    }
    setSaving(false);
  };
  const saveVariant = async (event: FormEvent<HTMLFormElement>, productId: string) => {
    event.preventDefault();
    if (!supabase || !authorized) return;
    const values = variantDrafts[productId] ?? blankVariant;
    const price = Number(values.price);
    const currentVariant = editingVariants[productId] ? products.find(item => item.id === productId)?.product_variants.find(item => item.id === editingVariants[productId]) : null;
    const stock = values.availability === "available" ? Math.max(1, currentVariant?.stock_quantity ?? 0) : 0;
    const discount = values.discount_percent.trim() ? Number(values.discount_percent) : 0;
    if (!values.pack_size.trim()) { setError("Enter the product pack size, for example 1 kg or 500 g."); return; }
    if (!Number.isFinite(price) || price <= 0) { setError("Enter a valid product price."); return; }
    if (!Number.isFinite(discount) || discount < 0 || discount >= 100) { setError("Enter a discount between 0 and 99 percent."); return; }
    const salePrice = discount > 0 ? Number((price * (1 - discount / 100)).toFixed(2)) : null;
    const startsAt = discount > 0 ? toIsoDateTime(values.sale_starts_at) : null;
    const endsAt = discount > 0 ? toIsoDateTime(values.sale_ends_at) : null;
    if (startsAt && endsAt && new Date(startsAt) >= new Date(endsAt)) { setError("The discount end date must be after its start date."); return; }
    setSaving(true); setError(""); setMessage("");
    const updateVariantId = editingVariants[productId] ?? null;
    const result = updateVariantId
      ? await supabase.from("product_variants").update({ pack_size: values.pack_size.trim(), price, sale_price: salePrice, sale_starts_at: startsAt, sale_ends_at: endsAt, stock_quantity: stock }).eq("id", updateVariantId).eq("product_id", productId).select("id").single()
      : await supabase.from("product_variants").insert({ product_id: productId, pack_size: values.pack_size.trim(), price, sale_price: salePrice, sale_starts_at: startsAt, sale_ends_at: endsAt, stock_quantity: stock }).select("id").single();
    if (result.error) setError(result.error.message);
    else {
      setMessage(updateVariantId ? "This pack size and its discount were updated for this product only." : "Pack size added to this product.");
      setVariantDrafts(current => ({ ...current, [productId]: blankVariant }));
      setEditingVariants(current => { const next = { ...current }; delete next[productId]; return next; });
      await load();
    }
    setSaving(false);
  };
  const editVariant = (variant: Variant) => {
    const discount = variant.sale_price != null && Number(variant.price) > 0 ? String(Math.round((1 - Number(variant.sale_price) / Number(variant.price)) * 100)) : "";
    setEditingVariants(current => ({ ...current, [variant.product_id]: variant.id }));
    setVariantDrafts(current => ({ ...current, [variant.product_id]: { pack_size: variant.pack_size, price: String(variant.price), availability: variant.stock_quantity > 0 ? "available" : "out_of_stock", discount_percent: discount, sale_starts_at: toLocalDateTime(variant.sale_starts_at), sale_ends_at: toLocalDateTime(variant.sale_ends_at) } }));
    setError(""); setMessage("");
  };
  const updateVariantDraft = (productId: string, patch: Partial<VariantDraft>) => setVariantDrafts(current => ({ ...current, [productId]: { ...(current[productId] ?? blankVariant), ...patch } }));
  const cancelVariantEdit = (productId: string) => {
    setVariantDrafts(current => ({ ...current, [productId]: blankVariant }));
    setEditingVariants(current => { const next = { ...current }; delete next[productId]; return next; });
  };
  const toggleVariantAvailability = async (variant: Variant) => {
    if (!supabase || !authorized) return;
    const nextStock = variant.stock_quantity > 0 ? 0 : 1;
    const { error: updateError } = await supabase.from("product_variants").update({ stock_quantity: nextStock }).eq("id", variant.id);
    if (updateError) setError(updateError.message);
    else { setMessage(nextStock > 0 ? "Pack size marked Available." : "Pack size marked Out of stock."); await load(); }
  };
  const deleteVariant = async (id: string, productId: string) => {
    if (!supabase || role !== "owner" || !window.confirm("Permanently delete this pack size? Existing order and inventory references may prevent deletion.")) return;
    const { data: deleted, error: deleteError } = await supabase.from("product_variants").delete().eq("id", id).eq("product_id", productId).select("id").maybeSingle();
    if (deleteError) setError(deleteError.message);
    else if (!deleted) setError("This pack size was not deleted. Refresh the catalogue or check whether it is still referenced by an order or inventory record.");
    else { setMessage("Pack size deleted."); await load(); }
  };
  const toggleProduct = async (product: Product) => {
    if (!supabase) return;
    const { error: updateError } = await supabase.from("products").update({ is_active: !product.is_active, updated_at: new Date().toISOString() }).eq("id", product.id);
    if (updateError) setError(updateError.message); else { setMessage(product.is_active ? "Product paused; it is hidden from the storefront." : "Product published to the storefront."); await load(); }
  };

  const deleteProduct = async (product: Product) => {
    if (!supabase || role !== "owner") return;
    const confirmed = window.confirm(`Permanently delete "${product.name}"? This cannot be undone. If existing order, stock or finance records depend on this product, the database will prevent deletion and preserve those records.`);
    if (!confirmed) return;
    setSaving(true); setError(""); setMessage("");
    const { data: deleted, error: deleteError } = await supabase.from("products").delete().eq("id", product.id).select("id").maybeSingle();
    if (deleteError) {
      setError(`Could not delete ${product.name}. It may be referenced by existing business records. You can pause it to remove it from the storefront instead. Details: ${deleteError.message}`);
    } else if (!deleted) {
      setError("This product was not deleted. Refresh the catalogue and try again.");
    } else {
      setMessage(`${product.name} was deleted.`);
      if (editing === product.id) { setEditing(null); setDraft(blankProduct); setMobileView("catalogue"); }
      if (expandedProductId === product.id) setExpandedProductId(null);
      await load();
    }
    setSaving(false);
  };

  if (loading) return <main className="admin-glass-shell grid min-h-screen place-items-center bg-[#f5f7f3] text-sm text-[#42694b]"><LoaderCircle className="animate-spin"/>Loading product manager…</main>;
  if (!authorized) return <main className="min-h-screen bg-[#f5f7f3] p-8"><div className="mx-auto max-w-lg rounded-2xl bg-white p-7"><h1 className="text-xl font-bold text-[#203b2a]">Product access</h1><p className="mt-3 text-sm text-red-700">{error}</p><Link href="/admin" className="mt-5 inline-flex text-sm font-bold text-[#315b43]">Back to admin</Link></div></main>;

  return <main data-mobile-view={mobileView} className="admin-glass-shell admin-products-page min-h-screen px-4 py-7 text-[#26392c] sm:px-8"><div className="mx-auto max-w-7xl">
    <Link href="/admin" className="inline-flex items-center gap-2 text-xs font-bold text-[#65806a]"><ArrowLeft size={14}/> Admin overview</Link>
    <div className="mt-5 flex flex-wrap items-end justify-between gap-4"><div><p className="text-[10px] font-extrabold uppercase tracking-[.2em] text-[#9a8351]">eCuisine · Store management</p><h1 className="mt-1 text-3xl font-bold tracking-tight text-[#173e2d] sm:text-4xl">Product studio</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-[#738071]">Add multiple pack sizes to each product. Set a separate price, availability and optional discount for every size, then manage them together from this product card.</p></div><div className="flex flex-wrap items-center gap-2"><Link href="/" target="_blank" className="inline-flex items-center gap-2 rounded-xl border border-[#dce6d8] bg-white/80 px-4 py-2.5 text-xs font-bold text-[#315b43]"><ExternalLink size={14}/> View storefront</Link><span className="rounded-xl bg-[#e7f1e4] px-4 py-2.5 text-xs font-bold text-[#315b43]">{products.length} products</span></div></div>
    <div className="admin-products-mobile-tabs" role="tablist" aria-label="Product Studio sections">
      <button type="button" role="tab" aria-selected={mobileView === "catalogue"} className={mobileView === "catalogue" ? "is-active" : ""} onClick={() => setMobileView("catalogue")}>Products <span>{products.length}</span></button>
      <button type="button" role="tab" aria-selected={mobileView === "editor"} className={mobileView === "editor" ? "is-active" : ""} onClick={() => setMobileView("editor")}>{editing ? "Edit product" : "Add product"}</button>
      <button type="button" role="tab" aria-selected={mobileView === "categories"} className={mobileView === "categories" ? "is-active" : ""} onClick={() => setMobileView("categories")}>Categories</button>
      <button type="button" role="tab" aria-selected={mobileView === "brand"} className={mobileView === "brand" ? "is-active" : ""} onClick={() => setMobileView("brand")}>Brand</button>
    </div>
    <div className="admin-products-brand-panel mt-6"><BrandLogoUploader /></div>
    <section className="admin-products-categories mt-7 rounded-2xl border border-[#e5ebe2] bg-white p-5 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-[10px] font-extrabold uppercase tracking-[.16em] text-[#9a8351]">Catalogue organisation</p><h2 className="mt-1 text-lg font-bold text-[#173e2d]">Category manager</h2><p className="mt-1 text-xs leading-5 text-[#738071]">Add, rename or delete categories. If a category has products, choose another category for them before deleting it. The products themselves are kept.</p></div><span className="rounded-full bg-[#eef4eb] px-3 py-1.5 text-[10px] font-bold text-[#42664a]">{categories.length} categories</span></div>
      <form onSubmit={saveCategory} className="mt-4 flex flex-col gap-2 sm:flex-row"><input required maxLength={80} value={categoryName} onChange={event=>setCategoryName(event.target.value)} placeholder="e.g. Grains and Flour" className="min-w-0 flex-1 rounded-xl border border-[#dfe7dc] bg-[#fbfcfa] px-3 py-3 text-sm outline-none focus:border-[#719477]"/><button disabled={categorySaving} className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#245b42] px-4 py-3 text-xs font-bold text-white disabled:opacity-60"><Save size={13}/>{categorySaving ? "Saving…" : editingCategoryId ? "Save category name" : "Add category"}</button>{editingCategoryId && <button type="button" onClick={()=>{setEditingCategoryId(null);setCategoryName("");}} className="rounded-xl border border-[#e1e8de] px-4 py-3 text-xs font-bold text-[#657463]">Cancel</button>}</form>
      <div className="mt-4 grid gap-2 sm:grid-cols-2">{categories.map(category=>{const assignedCount=products.filter(product=>product.category===category.name).length;return <div key={category.id} className="rounded-xl border border-[#edf0eb] bg-[#fbfcfa] px-3 py-3"><div className="flex items-center justify-between gap-3"><div className="min-w-0"><p className="truncate text-xs font-bold text-[#405744]">{category.name}</p><p className="mt-1 text-[10px] text-[#899487]">{assignedCount} assigned product(s)</p></div><div className="flex shrink-0 gap-1"><button type="button" onClick={()=>{setEditingCategoryId(category.id);setCategoryName(category.name);setError("");setMessage("");}} className="rounded-lg border border-[#e1e8de] px-2.5 py-1.5 text-[10px] font-bold text-[#42664a]">Rename</button>{role==="owner"&&<button type="button" onClick={()=>beginDeleteCategory(category)} aria-label={"Delete "+category.name} className="inline-flex items-center gap-1 rounded-lg border border-[#f0dfdc] px-2.5 py-1.5 text-[10px] font-bold text-[#a34b42]"><Trash2 size={12}/> Delete</button>}</div></div>{deleteCategoryId===category.id&&role==="owner"&&<div className="mt-3 rounded-lg border border-[#f0dfdc] bg-white p-3"><p className="text-[11px] font-bold text-[#8e4940]">Delete this category?</p>{assignedCount>0&&<label className="mt-2 block text-[10px] font-semibold text-[#667565]">Move its {assignedCount} product(s) to<select value={replacementCategoryId} onChange={event=>setReplacementCategoryId(event.target.value)} className="mt-1 w-full rounded-lg border border-[#dfe7dc] bg-white px-3 py-2 text-xs">{categories.filter(item=>item.id!==category.id).map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label>}<p className="mt-2 text-[10px] leading-4 text-[#899487]">Products and their product pages will be kept.</p><div className="mt-3 flex gap-2"><button type="button" disabled={categorySaving||(assignedCount>0&&!replacementCategoryId)} onClick={()=>void confirmDeleteCategory(category)} className="rounded-lg bg-[#a34b42] px-3 py-2 text-[10px] font-bold text-white disabled:opacity-50">{categorySaving?"Deleting…":"Confirm delete"}</button><button type="button" onClick={()=>{setDeleteCategoryId(null);setReplacementCategoryId("");}} className="rounded-lg border border-[#e1e8de] px-3 py-2 text-[10px] font-bold text-[#657463]">Cancel</button></div></div>}</div>})}</div>
    </section>

    <div className="admin-products-stats mt-6 grid gap-3 sm:grid-cols-3"><div className="rounded-2xl border border-white/80 bg-white/75 p-4 shadow-sm"><p className="text-[10px] font-bold uppercase tracking-wider text-[#899487]">Total products</p><p className="mt-2 text-2xl font-bold text-[#173e2d]">{products.length}</p><p className="mt-1 text-[10px] text-[#899487]">In your catalogue</p></div><div className="rounded-2xl border border-white/80 bg-white/75 p-4 shadow-sm"><p className="text-[10px] font-bold uppercase tracking-wider text-[#899487]">Published</p><p className="mt-2 text-2xl font-bold text-[#2d7548]">{products.filter(item => item.is_active).length}</p><p className="mt-1 text-[10px] text-[#899487]">Visible on the storefront</p></div><div className="rounded-2xl border border-white/80 bg-white/75 p-4 shadow-sm"><p className="text-[10px] font-bold uppercase tracking-wider text-[#899487]">Pack sizes</p><p className="mt-2 text-2xl font-bold text-[#b17a26]">{products.reduce((sum,item) => sum + (item.product_variants?.length ?? 0),0)}</p><p className="mt-1 text-[10px] text-[#899487]">Prices and availability</p></div></div>
    {error && <p role="alert" className="mt-5 rounded-xl bg-red-50 p-3 text-xs text-red-700">{error}</p>}
    {message && <p role="status" className="mt-5 rounded-xl bg-[#eaf3e8] p-3 text-xs text-[#386344]">{message}</p>}
    <div className="admin-products-workspace-grid mt-7 grid gap-6 lg:grid-cols-[.9fr_1.1fr]">
      <section className="admin-products-editor h-fit rounded-2xl border border-[#e5ebe2] bg-white p-5 shadow-sm sm:p-6"><div className="flex items-center justify-between"><h2 className="text-sm font-bold text-[#304735]">{editing ? "Edit one product" : "Create a product"}</h2><Package size={18} className="text-[#66806a]"/></div>
        <form onSubmit={saveProduct} className="mt-5 space-y-4">
          {editing && <p className="rounded-xl bg-[#eef5eb] px-3 py-2 text-[11px] font-bold text-[#386344]">Editing only: {products.find(item => item.id === editing)?.name}. Other products remain unchanged.</p>}
          {!editing && <div className="rounded-xl border border-[#dce8d7] bg-[#f5f9f2] px-3 py-3 text-[11px] leading-5 text-[#49634b]"><strong>Create the product once.</strong> Add every available pack size below. They will all appear under the same product, each with its own price, stock status and optional discount.</div>}
          <label className="block text-xs font-bold text-[#526352]">Product name<input required maxLength={100} value={draft.name} onChange={e=>setDraft({...draft,name:e.target.value,slug:editing?draft.slug:slugify(e.target.value)})} placeholder="e.g. Multigrain Tom Brown" className="mt-2 w-full rounded-xl border border-[#dfe7dc] bg-[#fbfcfa] px-3 py-3 text-sm outline-none focus:border-[#719477]"/></label>
          <label className="block text-xs font-bold text-[#526352]">URL slug<input required value={draft.slug} onChange={e=>setDraft({...draft,slug:slugify(e.target.value)})} placeholder="multigrain-tom-brown" className="mt-2 w-full rounded-xl border border-[#dfe7dc] bg-[#fbfcfa] px-3 py-3 text-sm outline-none focus:border-[#719477]"/></label>
          <label className="block text-xs font-bold text-[#526352]">Category<select required value={draft.category} onChange={e=>setDraft({...draft,category:e.target.value})} className="mt-2 w-full rounded-xl border border-[#dfe7dc] bg-[#fbfcfa] px-3 py-3 text-sm outline-none focus:border-[#719477]"><option value="" disabled>Select a category</option>{categories.map(category=><option key={category.id} value={category.name}>{category.name}</option>)}{draft.category && !categories.some(category=>category.name===draft.category) && <option value={draft.category}>{draft.category} (legacy)</option>}</select><span className="mt-1 block text-[10px] font-normal text-[#899487]">Manage category names in the Category Manager below.</span></label>
          {!editing && <div className="rounded-xl border border-[#e5ebe2] bg-[#fbfcfa] p-3">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div><h3 className="text-xs font-extrabold text-[#405744]">Pack sizes for this product</h3><p className="mt-1 text-[10px] font-normal text-[#899487]">Add one row for each size you sell. Every row belongs to this single product.</p></div>
              <button type="button" onClick={addNewProductVariant} className="inline-flex items-center gap-1 rounded-lg border border-[#cbdcc7] bg-white px-3 py-2 text-[10px] font-bold text-[#42664a]"><Plus size={12}/> Add another size</button>
            </div>
            <div className="space-y-3">
              {newProductVariants.map((variant, index) => <div key={index} className="rounded-lg border border-[#e5ebe2] bg-white p-3">
                <div className="mb-2 flex items-center justify-between"><span className="text-[10px] font-bold uppercase tracking-wider text-[#899487]">Pack size {index + 1}</span>{newProductVariants.length > 1 && <button type="button" onClick={() => removeNewProductVariant(index)} aria-label={"Remove pack size row " + (index + 1)} className="inline-flex items-center gap-1 text-[10px] font-bold text-[#a05f54]"><Trash2 size={12}/> Remove</button>}</div>
                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                  <label className="block text-[10px] font-bold text-[#667565]">Pack size<input required maxLength={40} value={variant.pack_size} onChange={e=>updateNewProductVariant(index,{pack_size:e.target.value})} placeholder="e.g. 500 g" className="mt-1 w-full rounded-lg border border-[#dfe7dc] px-3 py-2.5 text-xs"/></label>
                  <label className="block text-[10px] font-bold text-[#667565]">Price (₦)<input required type="number" min="0.01" step="0.01" value={variant.price} onChange={e=>updateNewProductVariant(index,{price:e.target.value})} placeholder="Enter price" className="mt-1 w-full rounded-lg border border-[#dfe7dc] px-3 py-2.5 text-xs"/></label>
                  <label className="block text-[10px] font-bold text-[#667565]">Availability<select value={variant.availability} onChange={e=>updateNewProductVariant(index,{availability:e.target.value as "available" | "out_of_stock"})} className="mt-1 w-full rounded-lg border border-[#dfe7dc] bg-white px-3 py-2.5 text-xs"><option value="available">In stock</option><option value="out_of_stock">Out of stock</option></select></label>
                  <label className="block text-[10px] font-bold text-[#667565]">Discount (% off)<input type="number" min="0" max="99" step="1" value={variant.discount_percent} onChange={e=>updateNewProductVariant(index,{discount_percent:e.target.value})} placeholder="0 = no discount" className="mt-1 w-full rounded-lg border border-[#dfe7dc] px-3 py-2.5 text-xs"/></label>
                </div>
              </div>)}
            </div>
          </div>}
          <label className="block text-xs font-bold text-[#526352]">Short description / tagline<input maxLength={220} value={draft.short_description} onChange={e=>setDraft({...draft,short_description:e.target.value})} placeholder="A concise line shown on product cards" className="mt-2 w-full rounded-xl border border-[#dfe7dc] bg-[#fbfcfa] px-3 py-3 text-sm outline-none focus:border-[#719477]"/></label>
          <label className="block text-xs font-bold text-[#526352]">Full product description<textarea rows={5} value={draft.description} onChange={e=>setDraft({...draft,description:e.target.value})} placeholder="Tell customers what makes this product special, how it is prepared and what to expect." className="mt-2 w-full rounded-xl border border-[#dfe7dc] bg-[#fbfcfa] px-3 py-3 text-sm outline-none focus:border-[#719477]"/></label>
          <label className="block text-xs font-bold text-[#526352]">Key highlights (one per line)<textarea rows={3} value={draft.highlights} onChange={e=>setDraft({...draft,highlights:e.target.value})} placeholder={"Made with carefully selected grains\nConvenient for breakfast"} className="mt-2 w-full rounded-xl border border-[#dfe7dc] bg-[#fbfcfa] px-3 py-3 text-sm outline-none focus:border-[#719477]"/></label>
          <label className="block text-xs font-bold text-[#526352]">Ingredients<textarea rows={2} value={draft.ingredients} onChange={e=>setDraft({...draft,ingredients:e.target.value})} placeholder="Enter only confirmed ingredients." className="mt-2 w-full rounded-xl border border-[#dfe7dc] bg-[#fbfcfa] px-3 py-3 text-sm outline-none focus:border-[#719477]"/></label>
          <label className="block text-xs font-bold text-[#526352]">How to use / preparation<textarea rows={2} value={draft.usage_instructions} onChange={e=>setDraft({...draft,usage_instructions:e.target.value})} placeholder="Preparation or serving instructions" className="mt-2 w-full rounded-xl border border-[#dfe7dc] bg-[#fbfcfa] px-3 py-3 text-sm outline-none focus:border-[#719477]"/></label>
          <label className="block text-xs font-bold text-[#526352]">Storage instructions<textarea rows={2} value={draft.storage_instructions} onChange={e=>setDraft({...draft,storage_instructions:e.target.value})} placeholder="How customers should store the product" className="mt-2 w-full rounded-xl border border-[#dfe7dc] bg-[#fbfcfa] px-3 py-3 text-sm outline-none focus:border-[#719477]"/></label>
          <label className="block text-xs font-bold text-[#526352]">Allergen / dietary information<textarea rows={2} value={draft.allergy_info} onChange={e=>setDraft({...draft,allergy_info:e.target.value})} placeholder="Declare known allergens or dietary information accurately" className="mt-2 w-full rounded-xl border border-[#dfe7dc] bg-[#fbfcfa] px-3 py-3 text-sm outline-none focus:border-[#719477]"/></label>
          <label className="block text-xs font-bold text-[#526352]">Nutrition information (JSON)<textarea rows={4} value={draft.nutrition_info} onChange={e=>setDraft({...draft,nutrition_info:e.target.value})} placeholder={'{"energy":"120 kcal","protein":"5 g"}'} className="mt-2 w-full rounded-xl border border-[#dfe7dc] bg-[#fbfcfa] px-3 py-3 font-mono text-xs outline-none focus:border-[#719477]"/><span className="mt-1 block text-[10px] font-normal text-[#899487]">Optional. Enter a valid JSON object using verified nutrition values.</span></label>
          <div className="block text-xs font-bold text-[#526352]">Product image<label className="mt-2 flex cursor-pointer items-center justify-center rounded-xl border border-dashed border-[#b9cbb6] bg-[#f7faf5] px-4 py-4 text-center text-xs font-semibold text-[#42664a]">{uploadingImage ? "Uploading image…" : "Choose product photo (max 5 MB)"}<input type="file" accept="image/jpeg,image/png,image/webp" disabled={uploadingImage} onChange={e=>void uploadProductImage(e.target.files?.[0])} className="sr-only"/></label>{draft.image_url && <div className="mt-3 flex items-center gap-3"><img src={draft.image_url} alt="Product preview" className="h-20 w-20 rounded-lg bg-white object-contain"/><button type="button" onClick={()=>setDraft({...draft,image_url:""})} className="text-[10px] font-bold text-red-600">Remove image</button></div>}</div>
          <div className="flex flex-wrap gap-5"><label className="flex items-center gap-2 text-xs font-semibold text-[#526352]"><input type="checkbox" checked={draft.is_featured} onChange={e=>setDraft({...draft,is_featured:e.target.checked})}/> Feature on homepage</label><label className="flex items-center gap-2 text-xs font-semibold text-[#526352]"><input type="checkbox" checked={draft.is_active} onChange={e=>setDraft({...draft,is_active:e.target.checked})}/> Published</label></div>
          <div className="flex gap-2"><button disabled={saving} className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#245b42] px-4 py-3 text-xs font-bold text-white disabled:opacity-60"><Save size={14}/>{saving ? "Saving…" : editing ? "Save product details" : "Create product with pack sizes"}</button>{editing && <button type="button" onClick={()=>{setEditing(null);setDraft(blankProduct);setMobileView("catalogue");}} className="rounded-xl border border-[#e1e8de] px-4 py-3 text-xs font-bold text-[#657463]">Cancel</button>}</div>
        </form>
      </section>
      <section className="admin-products-catalogue space-y-4"><div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-[10px] font-extrabold uppercase tracking-[.16em] text-[#9a8351]">Your inventory</p><h2 className="mt-1 text-xl font-bold text-[#173e2d]">Product catalogue</h2><p className="mt-1 text-xs text-[#899487]">Search, review and manage each product.</p></div><span className="rounded-full bg-white/80 px-3 py-2 text-[10px] font-bold text-[#536b57]">{filteredProducts.length} shown</span></div><div className="rounded-2xl border border-white/80 bg-white/75 p-3 shadow-sm"><label className="flex items-center gap-2 rounded-xl border border-[#e2e9df] bg-[#fbfcfa] px-3 py-2.5"><Search size={15} className="shrink-0 text-[#81917d]"/><input value={searchTerm} onChange={event=>setSearchTerm(event.target.value)} placeholder="Search products, categories or URL slugs…" className="min-w-0 flex-1 border-0 bg-transparent text-xs outline-none focus:ring-0"/></label><div className="mt-3 flex flex-wrap gap-2">{([{value:"all",label:"All products"},{value:"published",label:"Published"},{value:"paused",label:"Paused"}] as const).map(option=><button key={option.value} type="button" onClick={()=>setStatusFilter(option.value)} className={`rounded-full px-3 py-2 text-[10px] font-bold transition ${statusFilter===option.value?"bg-[#245b42] text-white shadow-sm":"border border-[#e2e9df] bg-white text-[#657463] hover:bg-[#f3f7f0]"}`}>{option.label}</button>)}</div></div>
        {!products.length && <div className="rounded-2xl border border-dashed border-[#cbd8c8] bg-white/80 p-9 text-center"><Package className="mx-auto text-[#88a088]" size={30}/><p className="mt-3 text-sm font-bold text-[#405744]">No products yet</p><p className="mt-1 text-xs text-[#8b9688]">Add your first product using the form.</p></div>}{products.length>0 && filteredProducts.length===0 && <div className="rounded-2xl border border-dashed border-[#cbd8c8] bg-white/80 p-9 text-center"><Search className="mx-auto text-[#88a088]" size={26}/><p className="mt-3 text-sm font-bold text-[#405744]">No matching products</p><p className="mt-1 text-xs text-[#8b9688]">Try another search or change the status filter.</p></div>}
        {filteredProducts.length>0 && <div className="admin-products-table-wrap overflow-x-auto rounded-2xl border border-[#dce1e5] bg-white shadow-sm"><table className="w-full min-w-[690px] border-collapse text-left"><thead className="bg-[#f3f5f6] text-[10px] uppercase tracking-wider text-[#68727b]"><tr><th className="px-4 py-3">Product</th><th className="px-4 py-3">Category</th><th className="px-4 py-3">Pack sizes</th><th className="px-4 py-3">Status</th><th className="px-4 py-3 text-right">Actions</th></tr></thead><tbody className="divide-y divide-[#edf0f2]">{filteredProducts.map(product=><tr key={product.id} className="text-xs hover:bg-[#fafbfc]"><td className="px-4 py-3"><div className="flex items-center gap-2"><span className="grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-lg bg-[#f0f2f4]">{product.image_url?<img src={product.image_url} alt="" className="h-full w-full object-cover"/>:<Package size={15}/>}</span><span className="min-w-0"><b className="block max-w-[190px] truncate text-[#252a2f]">{product.name}</b><small className="mt-1 block text-[9px] text-[#8a9299]">/{product.slug}</small></span></div></td><td className="px-4 py-3 text-[#59636b]">{product.category?.trim()||<span className="rounded-full bg-amber-50 px-2 py-1 text-[9px] font-bold text-amber-800">Uncategorised</span>}</td><td className="px-4 py-3 text-[#59636b]">{product.product_variants?.length??0}</td><td className="px-4 py-3"><span className={product.is_active?"rounded-full bg-[#edf3ef] px-2 py-1 text-[9px] font-bold text-[#315b42]":"rounded-full bg-[#f1f2f3] px-2 py-1 text-[9px] font-bold text-[#68727b]"}>{product.is_active?"Published":"Paused"}</span></td><td className="px-4 py-3"><div className="flex justify-end gap-1.5"><button type="button" onClick={()=>setExpandedProductId(current=>current===product.id?null:product.id)} className="rounded-lg border border-[#dce1e5] px-2.5 py-2 text-[10px] font-bold text-[#343b42]">{expandedProductId===product.id?"Close":"Manage"}</button><button type="button" onClick={()=>startEdit(product)} className="rounded-lg border border-[#dce1e5] px-2.5 py-2 text-[10px] font-bold text-[#343b42]">Edit</button>{role==="owner"&&<button type="button" disabled={saving} onClick={()=>void deleteProduct(product)} aria-label={`Delete ${product.name}`} className="rounded-lg border border-[#efdedd] px-2.5 py-2 text-[10px] font-bold text-[#a34b42] disabled:opacity-50"><Trash2 size={12}/></button>}</div></td></tr>)}</tbody></table></div>}
        {filteredProducts.map(product=><article key={product.id} className={`admin-product-card rounded-2xl border border-[#e5ebe2] bg-white p-4 shadow-sm sm:p-5 ${expandedProductId === product.id ? "is-expanded" : ""}`}>
          <div className="flex flex-wrap items-start justify-between gap-3"><div className="flex min-w-0 items-start gap-3"><div className="grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-xl bg-[#edf2e9] text-[#4a7652]">{product.image_url?<img src={product.image_url} alt="" className="h-full w-full object-cover"/>:<Package size={20}/>}</div><div className="min-w-0"><h3 className="font-bold text-[#304735]">{product.name}</h3><p className="mt-1 text-xs text-[#8a9687]">{product.category} · /products/{product.slug}</p>{product.short_description&&<p className="mt-1 line-clamp-2 text-xs text-[#607060]">{product.short_description}</p>}<div className="mt-2 flex flex-wrap gap-2"><span className={`rounded-full px-2 py-1 text-[9px] font-bold ${product.is_active?"bg-[#e9f3e7] text-[#3b7046]":"bg-[#f1f1ee] text-[#899184]"}`}>{product.is_active?"Published":"Paused"}</span>{product.is_featured&&<span className="rounded-full bg-[#f8f0df] px-2 py-1 text-[9px] font-bold text-[#96723a]">Featured</span>}<span className="admin-product-pack-count">{product.product_variants?.length ?? 0} pack sizes</span></div></div></div>
            <div className="flex flex-wrap gap-2">
              <button type="button" aria-expanded={expandedProductId === product.id} aria-controls={`product-details-${product.id}`} onClick={()=>setExpandedProductId(current => current === product.id ? null : product.id)} className="inline-flex items-center gap-1 rounded-lg border border-[#d8dce0] bg-[#f5f6f7] px-3 py-2 text-[10px] font-bold text-[#26292c]">
                {expandedProductId === product.id ? <ChevronUp size={12}/> : <ChevronDown size={12}/>} {expandedProductId === product.id ? "Close" : "Manage"}
              </button>
              <button onClick={()=>startEdit(product)} className="inline-flex items-center gap-1 rounded-lg bg-[#eef3eb] px-3 py-2 text-[10px] font-bold text-[#42664a]"><Pencil size={12}/> Edit</button>
              <button onClick={()=>void toggleProduct(product)} className="inline-flex items-center gap-1 rounded-lg border border-[#e6ebe3] px-3 py-2 text-[10px] font-bold text-[#697866]">{product.is_active?<EyeOff size={12}/>:<Eye size={12}/>} {product.is_active?"Pause":"Publish"}</button>
            </div>
          </div>
          <div id={`product-details-${product.id}`} className="admin-product-card-details"><div className="mt-4 border-t border-[#edf0eb] pt-4"><div className="mb-3 flex items-center justify-between"><h4 className="text-xs font-bold text-[#405744]">Pack sizes, prices & availability</h4><span className="text-[10px] text-[#899487]">{product.product_variants?.length ?? 0} variants</span></div>
            {product.product_variants?.length ? <div className="space-y-2">{product.product_variants.map(v=><div key={v.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#f8faf6] px-3 py-2"><div><p className="text-xs font-semibold text-[#405044]">{v.pack_size}</p><p className="mt-1 text-[10px] text-[#7b887c]">{v.sale_price != null ? <><span className="font-bold text-[#b45a3c]">{money(Number(v.sale_price))}</span> <span className="line-through">{money(Number(v.price))}</span> · {Math.round((1-Number(v.sale_price)/Number(v.price))*100)}% off</> : money(Number(v.price))} · {v.stock_quantity > 0 ? "Available" : "Out of stock"}</p></div><div className="flex flex-wrap gap-2"><button onClick={()=>void toggleVariantAvailability(v)} className={`rounded-lg px-2.5 py-1.5 text-[10px] font-bold ${v.stock_quantity > 0 ? "bg-[#edf3e9] text-[#42664a]" : "bg-[#f9ecea] text-[#a34b42]"}`}>{v.stock_quantity > 0 ? "Mark out of stock" : "Mark available"}</button><button onClick={()=>editVariant(v)} className="rounded-lg border border-[#e1e8de] px-2.5 py-1.5 text-[10px] font-bold text-[#42664a]">Edit</button>{role==="owner"&&<button onClick={()=>void deleteVariant(v.id,product.id)} aria-label="Delete pack size" className="rounded-lg border border-[#f0dfdc] p-1.5 text-[#a05f54]"><Trash2 size={12}/></button>}</div></div>)}</div>:<p className="text-xs text-[#899487]">No pack sizes yet. Add one below to make this product purchasable.</p>}
            <form onSubmit={e=>void saveVariant(e,product.id)} className="mt-3 space-y-2 rounded-xl border border-dashed border-[#dce5d8] p-3">
              <div className="grid gap-2 sm:grid-cols-3">
                <input required maxLength={40} type="text" value={(variantDrafts[product.id]??blankVariant).pack_size} onChange={e=>updateVariantDraft(product.id,{pack_size:e.target.value})} placeholder="Pack size (e.g. 1 kg)" aria-label={`Pack size for ${product.name}`} className="min-w-0 rounded-lg border border-[#dfe7dc] bg-white px-2 py-2 text-xs"/>
                <input required type="number" min="0.01" step="0.01" value={(variantDrafts[product.id]??blankVariant).price} onChange={e=>updateVariantDraft(product.id,{price:e.target.value})} placeholder="Regular price (₦)" className="min-w-0 rounded-lg border border-[#dfe7dc] px-2 py-2 text-xs"/>
                <select value={(variantDrafts[product.id]??blankVariant).availability} onChange={e=>updateVariantDraft(product.id,{availability:e.target.value as "available" | "out_of_stock"})} aria-label={`Availability for ${product.name}`} className="min-w-0 rounded-lg border border-[#dfe7dc] bg-white px-2 py-2 text-xs"><option value="available">Available</option><option value="out_of_stock">Out of stock</option></select>
              </div>
              <div className="grid gap-2 sm:grid-cols-3">
                <label className="text-[10px] font-bold text-[#667565]">Discount (% off)<input type="number" min="0" max="99" step="1" value={(variantDrafts[product.id]??blankVariant).discount_percent} onChange={e=>updateVariantDraft(product.id,{discount_percent:e.target.value})} placeholder="0 = no discount" className="mt-1 w-full rounded-lg border border-[#dfe7dc] bg-white px-2 py-2 text-xs"/></label>
                <label className="text-[10px] font-bold text-[#667565]">Sale starts (optional)<input type="datetime-local" value={(variantDrafts[product.id]??blankVariant).sale_starts_at} onChange={e=>updateVariantDraft(product.id,{sale_starts_at:e.target.value})} className="mt-1 w-full min-w-0 rounded-lg border border-[#dfe7dc] bg-white px-2 py-2 text-[10px]"/></label>
                <label className="text-[10px] font-bold text-[#667565]">Sale ends (optional)<input type="datetime-local" value={(variantDrafts[product.id]??blankVariant).sale_ends_at} onChange={e=>updateVariantDraft(product.id,{sale_ends_at:e.target.value})} className="mt-1 w-full min-w-0 rounded-lg border border-[#dfe7dc] bg-white px-2 py-2 text-[10px]"/></label>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-[10px] text-[#849080]">Discounts apply to this pack size only. Leave discount at 0 for the regular price.</p><div className="flex gap-2"><button disabled={saving} className="inline-flex items-center justify-center gap-1 rounded-lg bg-[#245b42] px-3 py-2 text-[10px] font-bold text-white"><Plus size={12}/>{editingVariants[product.id]?"Update this pack":"Add pack to this product"}</button>{editingVariants[product.id]&&<button type="button" onClick={()=>cancelVariantEdit(product.id)} className="text-[10px] font-bold text-[#738071]">Cancel edit</button>}</div></div>
            </form>
          </div>
          <div className="mt-4 border-t border-[#edf0eb] pt-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-xs font-bold text-[#405744]">Product image gallery</h4>
                <p className="mt-1 text-[10px] text-[#899487]">These extra photos appear when customers open this product. The main product photo above remains the catalogue cover.</p>
              </div>
              <span className="rounded-full bg-[#eef4eb] px-3 py-1.5 text-[10px] font-bold text-[#42664a]">{galleryFor(product).length} additional</span>
            </div>
            <label className="flex min-h-16 cursor-pointer items-center justify-center gap-3 rounded-xl border border-dashed border-[#b9cbb6] bg-[#f7faf5] px-4 py-4 text-center text-xs font-semibold text-[#42664a] transition hover:bg-[#eef5eb]">
              {galleryUploading[product.id] ? <LoaderCircle size={17} className="animate-spin"/> : <ImagePlus size={18}/>}
              <span>{galleryUploading[product.id] ? "Uploading gallery images…" : "Choose multiple product images"}</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                disabled={Boolean(galleryUploading[product.id])}
                onChange={event => {
                  const selectedFiles = event.target.files;
                  void uploadProductGalleryImages(product.id, selectedFiles);
                  event.target.value = "";
                }}
                className="sr-only"
              />
            </label>
            <p className="mt-2 text-[10px] leading-4 text-[#899487]">You can select several photos at once. JPEG, PNG and WebP are supported, up to 5 MB per image.</p>
            {galleryFor(product).length > 0 ? (
              <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                {galleryFor(product).map((image, index) => (
                  <div key={image.id} className="min-w-0 overflow-hidden rounded-xl border border-[#e5ebe2] bg-[#fbfcfa]">
                    <div className="relative aspect-square bg-[#f1f5ed]">
                      <img src={image.url} alt={image.alt_text || product.name} className="h-full w-full object-contain p-2"/>
                      <span className="absolute left-2 top-2 rounded-full bg-white/95 px-2 py-1 text-[9px] font-bold text-[#42664a] shadow-sm">{index + 1}</span>
                    </div>
                    <div className="flex items-center justify-between gap-1 border-t border-[#edf0eb] p-2">
                      <input
                        type="text"
                        maxLength={180}
                        defaultValue={image.alt_text || product.name}
                        aria-label={`Image description for ${product.name}, image ${index + 1}`}
                        onBlur={event => void saveGalleryAltText(product, image, event.currentTarget.value)}
                        className="min-w-0 w-full rounded-md border border-transparent bg-transparent px-1 py-1 text-[9px] font-semibold text-[#667565] outline-none focus:border-[#cbdcc7] focus:bg-white"
                      />
                      <div className="flex shrink-0 items-center gap-1">
                        <button type="button" onClick={() => void reorderGalleryImage(product, index, -1)} disabled={index === 0} aria-label="Move image earlier" className="grid h-7 w-7 place-items-center rounded-md border border-[#dfe7dc] bg-white text-[#42664a] disabled:opacity-30"><ArrowUp size={12}/></button>
                        <button type="button" onClick={() => void reorderGalleryImage(product, index, 1)} disabled={index === galleryFor(product).length - 1} aria-label="Move image later" className="grid h-7 w-7 place-items-center rounded-md border border-[#dfe7dc] bg-white text-[#42664a] disabled:opacity-30"><ArrowDown size={12}/></button>
                        <button type="button" onClick={() => void removeGalleryImage(product, image)} aria-label="Remove image from gallery" className="grid h-7 w-7 place-items-center rounded-md border border-[#f0dfdc] bg-white text-[#a05f54]"><X size={12}/></button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-3 rounded-xl bg-[#f8faf6] px-3 py-3 text-center text-[10px] text-[#899487]">No additional images yet. Upload more views of this product here.</p>
            )}
          </div>
          </div>
        </article>)}
      </section>
    </div>
  </div></main>;
}
