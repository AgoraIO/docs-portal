import { anchorSegments } from '@fumadocs/api-docs/auto-anchor';
import { type ReactNode, useEffect, useId, useState } from 'react';
import { resolveLocalOpenApiReference } from '@/lib/openapi/schema-tree';
import { useGlobalSchemaPresentation } from './GlobalSchemaPresentation';
import { OpenApiSchema, type OpenApiSchemaProps } from './OpenApiSchema';
import { OpenApiSectionHeading } from './OpenApiSectionHeading';

const record = (value: unknown): Record<string, unknown> | undefined =>
  value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;

/** Fumadocs unmounts inactive request media. Keep their real schema definitions
 * mounted for indexing and reveal the selected media before field navigation. */
export function OpenApiRequestMedia({
  document,
  requestBody,
  fallback,
  locale,
  method,
  ...renderers
}: {
  document?: unknown;
  requestBody: unknown;
  fallback: ReactNode;
  locale?: string;
  method: unknown;
} & Pick<
  OpenApiSchemaProps,
  'renderCodeblock' | 'renderMarkdown' | 'renderExtraDescription'
>) {
  const selectId = useId();
  const requestMethod = typeof method === 'string' ? method.toLowerCase() : '';
  const global = useGlobalSchemaPresentation();
  const body = record(resolveLocalOpenApiReference(document, requestBody));
  const media = Object.entries(record(body?.content) ?? {});
  const [selected, setSelected] = useState(media[0]?.[0]);
  const rootId = (name: string, index: number) =>
    global && index === 0
      ? 'body'
      : anchorSegments('request-body', name, 'body');
  const mediaKey = media.map(([name]) => name).join('\n');
  useEffect(() => {
    const names = mediaKey.split('\n');
    const reveal = () => {
      let hash = window.location.hash.slice(1);
      try {
        hash = decodeURIComponent(hash);
      } catch {
        /* Keep a malformed fragment literal, like the browser. */
      }
      const name = names.find((name, index) => {
        const id =
          global && index === 0
            ? 'body'
            : anchorSegments('request-body', name, 'body');
        return hash === id || hash.startsWith(id + '-field-');
      });
      setSelected(
        (current) =>
          name ?? (names.includes(current ?? '') ? current : names[0]),
      );
    };
    reveal();
    window.addEventListener('hashchange', reveal);
    return () => window.removeEventListener('hashchange', reveal);
  }, [mediaKey, global]);
  // Preserve the established one-media renderer and its published root anchors.
  if (media.length <= 1) return fallback;
  return (
    <section className="mt-8 min-w-0" data-openapi-request-media>
      <OpenApiSectionHeading id="request-body">
        {locale === 'zh-CN' ? '请求 Body' : 'Request Body'}
      </OpenApiSectionHeading>
      {typeof body?.description === 'string'
        ? renderers.renderMarkdown(body.description)
        : null}
      <label className="sr-only" htmlFor={selectId}>
        {locale === 'zh-CN' ? '请求媒体类型' : 'Request media type'}
      </label>
      <select
        id={selectId}
        className="my-3 h-11 max-w-full rounded-md border border-fd-border bg-fd-secondary px-2 text-sm"
        value={selected}
        onChange={(event) => setSelected(event.target.value)}
      >
        {media.map(([name]) => (
          <option key={name} value={name}>
            {name}
          </option>
        ))}
      </select>
      {media.map(([name, value], index) => (
        <div hidden={name !== selected} key={name}>
          {Object.hasOwn(record(value) ?? {}, 'schema') ? (
            <OpenApiSchema
              {...renderers}
              client={{
                as: 'body',
                name: 'body',
                rootId: rootId(name, index),
                required: body?.required === true,
              }}
              document={document}
              root={record(value)?.schema}
              readOnly={requestMethod === 'get'}
              writeOnly={requestMethod !== 'get'}
              showExample
            />
          ) : null}
        </div>
      ))}
    </section>
  );
}
