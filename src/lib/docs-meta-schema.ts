import { metaSchema } from 'fumadocs-mdx/config';
import { z } from 'zod';

const docsMetaExternalPageLinkSchema = z.object({
  external: z.literal(true).optional(),
  href: z
    .string()
    .min(1)
    .refine((value) => !value.includes(')'), {
      message: 'External page href cannot contain a closing parenthesis.',
    }),
  title: z
    .string()
    .min(1)
    .refine((value) => !value.includes(']'), {
      message: 'External page title cannot contain a closing bracket.',
    }),
});

const docsMetaPageGroupSchema = z.object({
  collapsible: z.boolean().optional(),
  icon: z.string().min(1).optional(),
  pages: z
    .array(z.union([z.string().min(1), docsMetaExternalPageLinkSchema]))
    .min(1),
  sidebarHidden: z.boolean().optional(),
  title: z.string().min(1),
  type: z.literal('group'),
});

const sidebarGroupEndMarker = '---{flat}---';

const docsMetaPageEntrySchema = z.union([
  z.string(),
  docsMetaExternalPageLinkSchema.transform(
    (entry) => `external:[${entry.title}](${entry.href})`,
  ),
  docsMetaPageGroupSchema.transform((entry) => {
    const iconPrefix = entry.icon ? `[${entry.icon}]` : '';
    const flags = entry.sidebarHidden
      ? '{hidden}'
      : entry.collapsible === undefined
        ? ''
        : entry.collapsible
          ? '{dropdown}'
          : '{flat}';

    const resolvedPages = entry.pages.map((page) =>
      typeof page === 'string'
        ? page
        : `external:[${page.title}](${page.href})`,
    );

    return [
      `---${iconPrefix}${entry.title}${flags}---`,
      ...resolvedPages,
      sidebarGroupEndMarker,
    ];
  }),
]);

const docsNavScopeSidebarPageSchema = z.object({
  title: z.string().min(1),
  url: z.string().min(1),
});

const docsNavScopeSidebarEntrySchema = z.union([
  docsNavScopeSidebarPageSchema,
  z.object({
    collapsible: z.boolean().optional(),
    pages: z.array(docsNavScopeSidebarPageSchema).min(1),
    title: z.string().min(1),
  }),
]);

export const docsNavScopeVersionSchema = z.object({
  href: z.string().min(1).optional(),
  id: z.string().min(1),
  label: z.string().min(1),
  path: z.string().min(1),
  sidebar: z.array(docsNavScopeSidebarEntrySchema).min(1).optional(),
});

const docsNavScopeVersionsSchema = z
  .array(docsNavScopeVersionSchema)
  .min(1)
  .refine(
    (versions) =>
      new Set(versions.map(({ id }) => id)).size === versions.length,
    {
      message: 'Version ids must be unique within a version list.',
    },
  );

const docsSearchPlatformsSchema = z.array(z.string().min(1)).min(1);

const docsNavScopeVersionOverrideSchema = z.object({
  path: z
    .string()
    .min(1)
    .refine(
      (path) =>
        path
          .split('/')
          .every(
            (segment) =>
              segment.length > 0 &&
              segment !== '.' &&
              segment !== '..' &&
              !/[\s\\?#:]/.test(segment),
          ),
      {
        message:
          'Override paths must contain non-empty relative path segments.',
      },
    ),
  // CN search facets of this nested publication. See cn-search-platform-scopes.mjs.
  searchPlatforms: docsSearchPlatformsSchema.optional(),
  versions: docsNavScopeVersionsSchema,
});

export const docsNavScopeSchema = z.object({
  defaultVersion: z.string().min(1).optional(),
  sidebar: z.array(docsNavScopeSidebarEntrySchema).min(1).optional(),
  platformTabs: z.boolean().optional(),
  presentation: z.enum(['dropdown', 'tabs']).optional(),
  // CN search only: published platform segment -> search facet.
  searchPlatformAliases: z.record(z.string(), z.string().min(1)).optional(),
  // CN search only: facets of single pages, by path relative to this directory.
  searchPlatformOverrides: z
    .array(
      z.object({
        path: z.string().min(1),
        searchPlatforms: docsSearchPlatformsSchema,
      }),
    )
    .optional(),
  // CN search only: facets of every page in this SDK reference.
  searchPlatforms: docsSearchPlatformsSchema.optional(),
  sharedSidebar: z.boolean().optional(),
  versionOverrides: z.array(docsNavScopeVersionOverrideSchema).optional(),
  versions: docsNavScopeVersionsSchema.optional(),
});

export const docsMetaSchema = metaSchema.extend({
  // Directory-wide search facets can be published without opening a sidebar scope.
  searchPlatforms: docsSearchPlatformsSchema.optional(),
  navScope: docsNavScopeSchema.optional(),
  openApiSidebarFromMeta: z.boolean().optional(),
  productSearchAliases: z.array(z.string().trim().min(1)).optional(),
  pages: z
    .array(docsMetaPageEntrySchema)
    .transform((entries) => entries.flat())
    .optional(),
  sidebarHidden: z.boolean().optional(),
  sidebarIndexTitle: z.string().min(1).optional(),
  sidebarLabels: z.record(z.string(), z.string().min(1)).optional(),
});

export type DocsMeta = z.infer<typeof docsMetaSchema>;
export type DocsNavScope = z.infer<typeof docsNavScopeSchema>;
export type DocsNavScopeVersion = z.infer<typeof docsNavScopeVersionSchema>;
