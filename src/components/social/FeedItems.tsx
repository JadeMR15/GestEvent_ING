import { Link } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { CalendarPlus, Compass, Newspaper, Sparkles } from "lucide-react";
import { useAssociationFallbacks } from "@/components/AssociationLogo";
import { AssociationAvatar, EventMiniCard, PostCard, timeAgo } from "@/components/social/SocialBits";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { db } from "@/lib/schools";
import { isPastEvent } from "@/lib/event-dates";
import { fetchVisibleEvents, POST_SELECT, useFollows, usePostLikes, type FeedEvent, type Post, type PublicAssociation } from "@/lib/social";

/**
 * Fil d'actu : récupération des données et rendu d'une publication, partagés entre
 * la page « Fil d'actu » (/feed) et le tableau de bord participant.
 * (Code déplacé tel quel depuis routes/feed.tsx : mêmes requêtes, même tri.)
 */

export type FeedItem =
  | { kind: "post"; at: string; post: Post }
  | { kind: "event"; at: string; event: FeedEvent };

export function useFeed() {
  const { associationId: myAssociation, membershipStatus } = useAuth();
  const [associations, setAssociations] = useState<PublicAssociation[]>([]);
  const [events, setEvents] = useState<FeedEvent[]>([]);
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const follows = useFollows(associations.map((a) => a.id));
  const fallbacks = useAssociationFallbacks(associations.map((a) => a.id));

  // Associations suivies + la sienne (organisateur validé).
  const followedIds = useMemo(() => {
    const ids = new Set(follows.following);
    if (myAssociation && membershipStatus === "approved") ids.add(myAssociation);
    return [...ids];
  }, [follows.following, myAssociation, membershipStatus]);
  const followedKey = [...followedIds].sort().join(",");

  useEffect(() => {
    (async () => {
      const [{ data }, visible] = await Promise.all([
        db.from("associations").select("id, name, description, logo_path, instagram, website, school_id, status, created_at, schools(name)")
          .eq("status", "active").order("name"),
        fetchVisibleEvents(),
      ]);
      setAssociations((data as PublicAssociation[] | null) ?? []);
      setEvents(visible);
    })();
  }, []);

  const loadPosts = useCallback(async () => {
    const ids = followedKey ? followedKey.split(",") : [];
    if (!ids.length) { setPosts([]); setLoading(false); return; }
    const { data } = await db.from("association_posts").select(POST_SELECT)
      .in("association_id", ids).order("created_at", { ascending: false }).limit(60);
    setPosts((data as Post[] | null) ?? []);
    setLoading(false);
  }, [followedKey]);

  useEffect(() => { if (follows.ready) loadPosts(); }, [follows.ready, loadPosts]);

  // Fil : actualités + nouveaux événements à venir des associations suivies, du plus récent au plus ancien.
  const items = useMemo<FeedItem[]>(() => {
    const ids = new Set(followedIds);
    const evs: FeedItem[] = events
      .filter((e) => e.association_id && ids.has(e.association_id) && !isPastEvent(e.starts_at))
      .map((e) => ({ kind: "event", at: e.created_at, event: e }));
    const ps: FeedItem[] = posts.map((p) => ({ kind: "post", at: p.created_at, post: p }));
    return [...ps, ...evs].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 80);
  }, [posts, events, followedIds]);

  const likes = usePostLikes(posts.map((p) => p.id));
  const byId = useMemo(() => Object.fromEntries(associations.map((a) => [a.id, a])), [associations]);

  return { associations, events, follows, fallbacks, followedIds, loadPosts, items, likes, byId, loading };
}

export type Feed = ReturnType<typeof useFeed>;

/** Une publication du fil (actu d'association ou nouvel événement). */
export function FeedItemCard({ item, feed, userId }: { item: FeedItem; feed: Feed; userId?: string }) {
  const { fallbacks, likes, byId, loadPosts } = feed;
  return item.kind === "post" ? (
    <PostCard post={item.post} fallbackLogo={fallbacks[item.post.association_id]}
      likes={likes.counts[item.post.id] ?? 0} liked={likes.mine.has(item.post.id)} onLike={() => likes.toggle(item.post.id)}
      canDelete={item.post.author_id === userId} onDeleted={loadPosts} />
  ) : (
    <Card>
      <CardContent className="space-y-3 p-4">
        <div className="flex items-center gap-3">
          {item.event.association_id && byId[item.event.association_id] && (
            <Link to="/associations/$associationId" params={{ associationId: item.event.association_id }}>
              <AssociationAvatar name={byId[item.event.association_id].name} logoPath={byId[item.event.association_id].logo_path}
                fallback={fallbacks[item.event.association_id]} className="!h-10 !w-10 !rounded-full text-xs" />
            </Link>
          )}
          <div className="min-w-0 flex-1 text-sm">
            <p>
              {item.event.association_id
                ? <Link to="/associations/$associationId" params={{ associationId: item.event.association_id }} className="font-semibold hover:text-primary hover:underline">{item.event.association}</Link>
                : <span className="font-semibold">{item.event.association}</span>}
              {" "}<span className="text-muted-foreground">a publié un événement</span>
            </p>
            <p className="flex items-center gap-1 text-xs text-muted-foreground"><CalendarPlus className="h-3.5 w-3.5" />{timeAgo(item.event.created_at)}</p>
          </div>
        </div>
        <EventMiniCard event={item.event} />
      </CardContent>
    </Card>
  );
}

/** États vides du fil : aucun abonnement, ou rien de neuf. */
export function FeedEmpty({ noFollows, suggestions }: { noFollows: boolean; suggestions?: ReactNode }) {
  return noFollows ? (
    <Card className="border-2 border-dashed">
      <CardContent className="space-y-5 py-8">
        <div className="text-center">
          <Sparkles className="mx-auto mb-2 h-9 w-9 text-primary/60" />
          <p className="text-lg font-semibold">Ton fil est vide pour l'instant</p>
          <p className="text-sm text-muted-foreground">Abonne-toi à des associations pour voir leurs actus et leurs nouveaux événements ici.</p>
        </div>
        {suggestions && <div className="mx-auto max-w-md">{suggestions}</div>}
        <div className="text-center">
          <Button asChild variant="outline"><Link to="/associations"><Compass className="mr-2 h-4 w-4" />Découvrir toutes les associations</Link></Button>
        </div>
      </CardContent>
    </Card>
  ) : (
    <Card className="border-2 border-dashed">
      <CardContent className="py-10 text-center text-sm text-muted-foreground">
        <Newspaper className="mx-auto mb-2 h-8 w-8 text-primary/40" />
        Rien de neuf pour l'instant chez tes associations.
      </CardContent>
    </Card>
  );
}
