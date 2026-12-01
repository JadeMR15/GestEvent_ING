import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo } from "react";
import { Compass, Loader2 } from "lucide-react";
import { ProtectedLayout } from "@/components/ProtectedLayout";
import { AssociationAvatar, FollowButton } from "@/components/social/SocialBits";
import { FeedEmpty, FeedItemCard, useFeed } from "@/components/social/FeedItems";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { isPastEvent } from "@/lib/event-dates";

export const Route = createFileRoute("/feed")({
  component: () => (
    <ProtectedLayout allow={["participant"]}>
      <Feed />
    </ProtectedLayout>
  ),
  head: () => ({ meta: [{ title: "Fil d'actu — Plav'" }] }),
});

function Feed() {
  const { user, schoolId, associationId: myAssociation } = useAuth();
  const feed = useFeed();
  const { associations, events, follows, fallbacks, followedIds, items, loading } = feed;

  // Suggestions : associations non suivies, de mon école d'abord, puis les plus actives.
  const suggestions = useMemo(() => {
    const upcoming: Record<string, number> = {};
    for (const e of events) if (e.association_id && !isPastEvent(e.starts_at)) upcoming[e.association_id] = (upcoming[e.association_id] ?? 0) + 1;
    return associations
      .filter((a) => !follows.following.has(a.id) && a.id !== myAssociation)
      .sort((a, b) => Number(b.school_id === schoolId) - Number(a.school_id === schoolId)
        || (upcoming[b.id] ?? 0) - (upcoming[a.id] ?? 0) || (follows.counts[b.id] ?? 0) - (follows.counts[a.id] ?? 0))
      .slice(0, 6);
  }, [associations, events, follows.following, follows.counts, myAssociation, schoolId]);

  const followed = associations.filter((a) => follows.following.has(a.id));

  const suggestionList = (
    <ul className="space-y-3">
      {suggestions.map((a) => (
        <li key={a.id} className="flex items-center gap-3">
          <Link to="/associations/$associationId" params={{ associationId: a.id }} className="flex min-w-0 flex-1 items-center gap-3">
            <AssociationAvatar name={a.name} logoPath={a.logo_path} fallback={fallbacks[a.id]} className="!h-10 !w-10 !rounded-full text-xs" />
            <span className="min-w-0">
              <span className="block truncate text-sm font-semibold hover:text-primary">{a.name}</span>
              <span className="block truncate text-xs text-muted-foreground">{a.schools?.name}</span>
            </span>
          </Link>
          <FollowButton size="sm" following={false} onToggle={() => follows.toggle(a.id, a.name)} />
        </li>
      ))}
    </ul>
  );

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <div className="min-w-0 space-y-4">
        <div>
          <h1 className="md:sr-only">Fil d'actu</h1>
          <p className="text-muted-foreground">Les nouveautés des associations que tu suis.</p>
        </div>

        {loading || !follows.ready ? (
          <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
        ) : followedIds.length === 0 || items.length === 0 ? (
          <FeedEmpty noFollows={followedIds.length === 0} suggestions={suggestions.length > 0 ? suggestionList : undefined} />
        ) : (
          items.map((it) => (
            <FeedItemCard key={it.kind === "post" ? `p-${it.post.id}` : `e-${it.event.id}`} item={it} feed={feed} userId={user?.id} />
          ))
        )}
      </div>

      <aside className="hidden space-y-4 lg:block">
        <Card>
          <CardHeader className="pb-3"><CardTitle className="text-base">Mes abonnements ({followed.length})</CardTitle></CardHeader>
          <CardContent>
            {followed.length === 0 ? <p className="text-sm text-muted-foreground">Aucun pour l'instant.</p> : (
              <ul className="space-y-2.5">
                {followed.map((a) => (
                  <li key={a.id}>
                    <Link to="/associations/$associationId" params={{ associationId: a.id }} className="flex items-center gap-3 hover:text-primary">
                      <AssociationAvatar name={a.name} logoPath={a.logo_path} fallback={fallbacks[a.id]} className="!h-9 !w-9 !rounded-full text-xs" />
                      <span className="truncate text-sm font-medium">{a.name}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
        {suggestions.length > 0 && followedIds.length > 0 && (
          <Card>
            <CardHeader className="pb-3"><CardTitle className="text-base">Suggestions</CardTitle></CardHeader>
            <CardContent>{suggestionList}</CardContent>
          </Card>
        )}
        <Button asChild variant="outline" className="w-full"><Link to="/associations"><Compass className="mr-2 h-4 w-4" />Toutes les associations</Link></Button>
      </aside>
    </div>
  );
}
