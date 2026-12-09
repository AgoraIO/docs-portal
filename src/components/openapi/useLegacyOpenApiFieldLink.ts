import { useEffect, useRef } from 'react';
import { decodeOpenApiSchemaPathItems } from '@/lib/openapi/schema-path';

export type LegacyOpenApiQueryLinks = {
  rootId: string;
  targets: ReadonlyMap<string, { anchor: string; oldFieldAnchor: string }>;
};

export function getLegacyOpenApiQueryKey(
  path: string | null,
  name: string | null,
) {
  if (!path || !name) return;
  try {
    const decoded = decodeOpenApiSchemaPathItems(path);
    if (!Array.isArray(decoded) || !decoded.length) return;
    const items = decoded.map((item: unknown) => {
      if (
        !item ||
        typeof item !== 'object' ||
        !('$ref' in item) ||
        !('name' in item) ||
        typeof item.$ref !== 'string' ||
        typeof item.name !== 'string'
      )
        return undefined;
      const tabs = 'tabValues' in item ? item.tabValues : undefined;
      if (
        tabs !== undefined &&
        (!Array.isArray(tabs) ||
          tabs.some((value) => typeof value !== 'string'))
      )
        return undefined;
      return {
        $ref: item.$ref,
        name: item.name,
        ...(Array.isArray(tabs) && tabs.length ? { tabValues: tabs } : {}),
      };
    });
    if (items.some((item) => !item)) return;
    return JSON.stringify([items, name]);
  } catch {
    return;
  }
}

type Registration = {
  aliases: ReadonlyMap<string, string>;
  queryLinks?: LegacyOpenApiQueryLinks;
  pathname: string;
};
type Registry = {
  entries: Set<Registration>;
  scheduled: boolean;
  schedule: () => void;
};
const registries = new WeakMap<Document, Registry>();

function migrateRegisteredLinks(document: Document, registry: Registry) {
  const view = document.defaultView;
  if (!view) return;
  let hash: string;
  try {
    hash = decodeURIComponent(view.location.hash.slice(1));
  } catch {
    return;
  }
  const candidates = new Set<string>();
  const search = new URLSearchParams(view.location.search);
  const queryKey = getLegacyOpenApiQueryKey(
    search.get('path'),
    search.get('s-highlight'),
  );
  for (const entry of registry.entries) {
    if (entry.pathname !== view.location.pathname) continue;
    const canonical = entry.aliases.get(hash);
    if (canonical) {
      if (document.getElementById(hash)) return;
      candidates.add(canonical);
    } else if (queryKey && entry.queryLinks?.rootId === hash) {
      const target = entry.queryLinks.targets.get(queryKey);
      if (!target) continue;
      if (document.getElementById(target.oldFieldAnchor)) return;
      candidates.add(target.anchor);
    }
  }
  if (candidates.size !== 1) return;
  const canonical = [...candidates][0];
  // A deferred schema can create its target after navigation. Multiple live
  // targets are ambiguous; a missing target can still be revealed by its owner.
  if (
    [...document.querySelectorAll('[id]')].filter(
      (element) => element.id === canonical,
    ).length > 1
  )
    return;
  const oldURL = view.location.href;
  const url = new URL(oldURL);
  url.hash = canonical;
  view.history.replaceState(view.history.state, '', url);
  view.dispatchEvent(
    new HashChangeEvent('hashchange', { oldURL, newURL: url.href }),
  );
}

/** Register every candidate before resolving a legacy address for this page. */
export function useLegacyOpenApiFieldLink(
  aliases: ReadonlyMap<string, string>,
  queryLinks?: LegacyOpenApiQueryLinks,
) {
  const ownerPath = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (!aliases.size && !queryLinks?.targets.size) return;
    ownerPath.current ??= window.location.pathname;
    let registry = registries.get(document);
    if (!registry) {
      const created: Registry = {
        entries: new Set(),
        scheduled: false,
        schedule: () => {},
      };
      created.schedule = () => {
        if (created.scheduled) return;
        created.scheduled = true;
        // React registers sibling effects in one commit before this microtask.
        queueMicrotask(() => {
          created.scheduled = false;
          if (created.entries.size) migrateRegisteredLinks(document, created);
        });
      };
      registry = created;
      registries.set(document, created);
      window.addEventListener('hashchange', created.schedule);
    }
    const current = registry;
    const entry = { aliases, queryLinks, pathname: ownerPath.current };
    current.entries.add(entry);
    current.schedule();
    return () => {
      current.entries.delete(entry);
      if (!current.entries.size) {
        window.removeEventListener('hashchange', current.schedule);
        registries.delete(document);
      }
    };
  }, [aliases, queryLinks]);
}
