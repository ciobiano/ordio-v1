// packages/convex/convex/backgrounds.ts
// User-uploaded background video loops and still images.
import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { getCurrentUser, requireUser } from "./auth";
import { validateBackgroundUpload } from "@Ordio/shared";

/**
 * Claim a blob the client has already pushed into storage.
 *
 * The ordering is forced on us: the client cannot name a file until it has
 * POSTed it to a signed upload URL, so by the time this mutation runs the bytes
 * are already stored and billed. Every path out of here must therefore either
 * write a `backgroundAssets` row pointing at the blob, or delete the blob —
 * anything else strands a file that nothing can ever name again, since the row
 * was its only pointer.
 *
 * Rejections *return* rather than throw, and that is load-bearing. A Convex
 * mutation is a transaction; a throw unwinds the whole thing, and Convex does
 * not document `ctx.storage.delete` as exempt. `delete` followed by `throw`
 * would read like cleanup while quite possibly rolling the cleanup back with
 * everything else. Committing the deletion is the only way to be sure it
 * happened, and a commit means returning normally.
 */
export const uploadBackground = mutation({
  args: {
    storageId: v.id("_storage"),
    label: v.optional(v.string()),
    mediaType: v.union(v.literal("video"), v.literal("image")),
    durationSec: v.optional(v.number()), // required for video, absent for image
    sizeBytes: v.number(),
  },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);

    // No tier check. `FEATURE_GATES.background_upload` is 'free' and nothing is
    // for sale, so a `creator` requirement here was a door with no key: it
    // rejected every account in existence while the UI advertised the feature
    // as available. Spend is bounded by the credit ledger, and storage by
    // MAX_BACKGROUNDS_PER_USER below.

    const existing = await ctx.db
      .query("backgroundAssets")
      .withIndex("by_user_id", (q) => q.eq("userId", user.tokenIdentifier))
      .collect();

    const verdict = validateBackgroundUpload({
      mediaType: args.mediaType,
      sizeBytes: args.sizeBytes,
      durationSec: args.durationSec,
      existingCount: existing.length,
    });

    if (!verdict.ok) {
      // The blob is live in storage and about to become unreferenceable. This
      // delete and the `return` below commit together.
      await ctx.storage.delete(args.storageId);
      return { ok: false as const, reason: verdict.reason, message: verdict.message };
    }

    const assetId = await ctx.db.insert("backgroundAssets", {
      userId: user.tokenIdentifier,
      storageId: args.storageId,
      label: args.label,
      mediaType: args.mediaType,
      durationSec: args.durationSec,
      sizeBytes: args.sizeBytes,
      createdAt: Date.now(),
    });
    return { ok: true as const, assetId };
  },
});

export const listMyBackgrounds = query({
  args: {},
  handler: async (ctx) => {
    const identity = await getCurrentUser(ctx);
    if (!identity) return [];
    return await ctx.db
      .query("backgroundAssets")
      .withIndex("by_user_id", (q) => q.eq("userId", identity.tokenIdentifier))
      .collect();
  },
});

export const getBackgroundUrl = query({
  args: { assetId: v.id("backgroundAssets") },
  handler: async (ctx, { assetId }) => {
    const user = await requireUser(ctx);
    const asset = await ctx.db.get(assetId);
    if (!asset) return null;
    // Ownership check — never expose storage URLs to non-owners
    if (asset.userId !== user.tokenIdentifier) return null;
    return await ctx.storage.getUrl(asset.storageId);
  },
});

export const deleteBackgroundAsset = mutation({
  args: { assetId: v.id("backgroundAssets") },
  handler: async (ctx, { assetId }) => {
    const user = await requireUser(ctx);
    const asset = await ctx.db.get(assetId);
    if (!asset) return;
    if (asset.userId !== user.tokenIdentifier) {
      throw new Error("Not authorized to delete this background");
    }
    await ctx.storage.delete(asset.storageId);
    await ctx.db.delete(assetId);
  },
});
