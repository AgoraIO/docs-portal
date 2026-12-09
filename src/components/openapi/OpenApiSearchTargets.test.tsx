import {
  act,
  cleanup,
  fireEvent,
  render,
  waitFor,
} from '@testing-library/react';
import { load } from 'cheerio';
import type { OpenAPIPageProps } from 'fumadocs-openapi/ui';
import { StrictMode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, expect, it } from 'vitest';
import { FumadocsOpenApiContent } from './FumadocsOpenApiContent';

function makeResponseIdentityProps(
  statuses = ['200', '200-extra', '非 200', '非 2XX', '2XX', 'default'],
) {
  return {
    operations: [{ method: 'get', path: '/response-identities' }],
    payload: {
      bundled: {
        openapi: '3.2.0',
        info: { title: 'Response identities', version: '1' },
        paths: {
          '/response-identities': {
            get: {
              responses: Object.fromEntries(
                statuses.map((status) => [
                  status,
                  {
                    description: `${status} response`,
                    headers: {
                      ...(status.replace(/\s/g, '') === '非200'
                        ? {
                            'X-Failure-Only': {
                              description: `${status} unique header`,
                              schema: { type: 'string' },
                            },
                          }
                        : {}),
                      'X-Status': {
                        description: `${status} header`,
                        schema: { type: 'string' },
                      },
                    },
                    content: {
                      'application/json': {
                        schema: {
                          type: 'object',
                          properties: {
                            ...(status.replace(/\s/g, '') === '非200'
                              ? {
                                  failureOnly: {
                                    type: 'string',
                                    description: `${status} unique detail`,
                                  },
                                }
                              : {}),
                            status: {
                              type: 'string',
                              description: `${status} field`,
                            },
                          },
                        },
                      },
                    },
                  },
                ]),
              ),
            },
          },
        },
      },
    },
  } as OpenAPIPageProps;
}
const responseIdentityProps = makeResponseIdentityProps();

it.each(['zh-CN', 'en'])(
  'keeps equal response field names unique across authored status keys in %s',
  (locale) => {
    const $ = load(
      renderToStaticMarkup(
        <FumadocsOpenApiContent
          locale={locale}
          pageProps={responseIdentityProps}
        />,
      ),
    );
    const targets = $('script[data-openapi-search-targets]')
      .toArray()
      .flatMap((e) => JSON.parse($(e).text()))
      .filter((target) => target.name === 'status');
    expect(targets).toHaveLength(6);
    expect(new Set(targets.map((target) => target.scope)).size).toBe(6);
    for (const target of targets) {
      expect(
        $('[id]').filter((_, node) => $(node).attr('id') === target.anchor),
      ).toHaveLength(1);
    }
    const headers = $('script[data-openapi-search-targets]')
      .toArray()
      .flatMap((e) => JSON.parse($(e).text()))
      .filter((target) => target.name === 'X-Status');
    expect(headers).toHaveLength(6);
    expect(new Set(headers.map((target) => target.anchor)).size).toBe(6);
  },
);

it.each(['zh-CN', 'en'])(
  'publishes exact field targets from the actual rendered schema in %s',
  (locale) => {
    const pageProps = {
      operations: [{ method: 'post', path: '/agents' }],
      payload: {
        bundled: {
          openapi: '3.2.0',
          info: { title: 'Agent API', version: '1' },
          paths: {
            '/agents': {
              post: {
                operationId: 'start-agent',
                requestBody: {
                  content: {
                    'application/json': {
                      schema: {
                        type: 'object',
                        properties: {
                          properties: {
                            type: 'object',
                            properties: {
                              avatar: {
                                type: 'object',
                                properties: {
                                  enable: {
                                    type: 'boolean',
                                    description:
                                      'Enable <avatar> & keep </script> literal.',
                                  },
                                },
                              },
                            },
                          },
                        },
                      },
                      example: { unrelated: 'notAFieldDefinition' },
                    },
                  },
                },
                responses: { '200': { description: 'OK' } },
              },
            },
          },
        },
      },
    } as OpenAPIPageProps;
    const html = renderToStaticMarkup(
      <FumadocsOpenApiContent locale={locale} pageProps={pageProps} />,
    );
    const $ = load(html);
    const catalogs = $('script[data-openapi-search-targets]')
      .toArray()
      .flatMap((e) => JSON.parse($(e).text()));
    const enable = catalogs.find((t) => t.path === 'properties.avatar.enable');
    expect(enable).toMatchObject({
      name: 'enable',
      description: 'Enable <avatar> & keep </script> literal.',
      type: 'boolean',
    });
    expect(
      $('[id]')
        .toArray()
        .some((e) => $(e).attr('id') === enable.anchor),
    ).toBe(true);
    expect(catalogs.some((t) => t.name === 'notAFieldDefinition')).toBe(false);
  },
);

const variantProps = {
  operations: [{ method: 'get', path: '/variants' }],
  payload: {
    bundled: {
      openapi: '3.2.0',
      info: { title: 'Variants', version: '1' },
      paths: {
        '/variants': {
          get: {
            requestBody: {
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    properties: {
                      jsonOnly: {
                        type: 'string',
                        description: 'JSON request field.',
                      },
                    },
                  },
                },
                'application/xml': {
                  schema: {
                    type: 'object',
                    properties: {
                      xmlOnly: {
                        type: 'string',
                        description: 'XML request field.',
                      },
                    },
                  },
                },
              },
            },
            responses: {
              '200': {
                description: 'OK',
                content: {
                  'application/json': {
                    schema: {
                      type: 'object',
                      properties: {
                        items: {
                          type: 'array',
                          items: { $ref: '#/components/schemas/Item' },
                        },
                      },
                    },
                  },
                },
              },
              '400': {
                description: 'Invalid',
                headers: {
                  'X-Error-Trace': {
                    description: 'Error trace header.',
                    schema: { type: 'string' },
                  },
                },
                content: {
                  'application/json': {
                    schema: {
                      type: 'object',
                      properties: {
                        reason: {
                          oneOf: [
                            {
                              type: 'object',
                              properties: {
                                detail: {
                                  type: 'string',
                                  description: 'First branch.',
                                },
                              },
                            },
                            {
                              type: 'object',
                              properties: {
                                detail: {
                                  type: 'integer',
                                  description: 'Second branch.',
                                },
                              },
                            },
                          ],
                        },
                      },
                    },
                  },
                  'application/json-patch+json': {
                    schema: {
                      type: 'object',
                      properties: {
                        patchOnly: {
                          type: 'string',
                          description: 'Patch detail.',
                        },
                      },
                    },
                  },
                  'text/plain': {
                    schema: {
                      type: 'object',
                      properties: {
                        detail: {
                          type: 'string',
                          description: 'Plain detail.',
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
      components: {
        schemas: {
          Item: {
            type: 'object',
            properties: {
              id: { type: 'string', description: 'Reused item identifier.' },
            },
          },
        },
      },
    },
  },
} as OpenAPIPageProps;

it.each(['zh-CN', 'en'])(
  'indexes arrays, reused schemas, inactive statuses/media and distinct union branches in %s',
  (locale) => {
    const $ = load(
      renderToStaticMarkup(
        <FumadocsOpenApiContent locale={locale} pageProps={variantProps} />,
      ),
    );
    const targets = $('script[data-openapi-search-targets]')
      .toArray()
      .flatMap((e) => JSON.parse($(e).text()));
    expect(
      targets.some(
        (t) => t.name === 'id' && t.description === 'Reused item identifier.',
      ),
    ).toBe(true);
    expect(targets.some((t) => t.description === 'Plain detail.')).toBe(true);
    expect(targets.some((t) => t.name === 'jsonOnly')).toBe(true);
    expect(targets.some((t) => t.name === 'xmlOnly')).toBe(true);
    expect(
      targets.some(
        (t) => t.name === 'X-Error-Trace' && t.scope === 'response-headers-400',
      ),
    ).toBe(true);
    const branches = targets.filter((t) =>
      ['First branch.', 'Second branch.'].includes(t.description),
    );
    expect(branches).toHaveLength(2);
    expect(new Set(targets.map((t) => t.anchor)).size).toBe(targets.length);
    for (const target of targets)
      expect(
        $('[id]')
          .toArray()
          .filter((e) => $(e).attr('id') === target.anchor),
      ).toHaveLength(1);
  },
);

afterEach(() => {
  cleanup();
  window.history.replaceState(null, '', '/');
});

function responseTargets(locale: string, props: OpenAPIPageProps) {
  const $ = load(
    renderToStaticMarkup(
      <FumadocsOpenApiContent locale={locale} pageProps={props} />,
    ),
  );
  return $('script[data-openapi-search-targets]')
    .toArray()
    .flatMap((node) => JSON.parse($(node).text()));
}

it.each(['zh-CN', 'en'])(
  'leaves a legacy link ambiguous across response owners unchanged in %s',
  async (locale) => {
    const oldProps = makeResponseIdentityProps(['非 200']);
    const oldTarget = responseTargets(locale, oldProps).find(
      (item) => item.description === '非 200 unique detail',
    );
    render(<FumadocsOpenApiContent locale={locale} pageProps={oldProps} />);
    const oldRow = document
      .getElementById(oldTarget.anchor)
      ?.closest('.openapi-schema-field-row');
    const short = oldRow?.querySelector('[id^="responses-200-"]')?.id;
    expect(short).toBeTruthy();
    cleanup();
    for (const anchor of [oldTarget.anchor, short]) {
      window.history.replaceState(null, '', '/#' + anchor);
      await act(async () => {
        render(
          <StrictMode>
            <FumadocsOpenApiContent
              locale={locale}
              pageProps={makeResponseIdentityProps(['200', '非200', '非 200'])}
            />
          </StrictMode>,
        );
        await Promise.resolve();
      });
      expect(window.location.hash).toBe('#' + anchor);
      expect(
        document.querySelector('[data-openapi-schema-highlighted]'),
      ).toBeNull();
      cleanup();
    }
  },
);

it.each(['zh-CN', 'en'])(
  'keeps old copied root/query URLs and short field aliases working in %s',
  async (locale) => {
    const descriptor = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
    let copied: string | undefined;
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: async (value: string) => {
          copied = value;
        },
      },
    });
    try {
      const oldProps = makeResponseIdentityProps(['非 200']);
      render(<FumadocsOpenApiContent locale={locale} pageProps={oldProps} />);
      const row = [
        ...document.querySelectorAll('.openapi-schema-field-row'),
      ].find((row) => row.querySelector('code')?.textContent === 'failureOnly');
      expect(row).toBeTruthy();
      const short = row?.querySelector('[id^="responses-200-"]')?.id;
      expect(short).toBeTruthy();
      fireEvent.click(row?.querySelector('button') as HTMLButtonElement);
      await waitFor(() => expect(copied).toBeTruthy());
      const oldUrl = new URL(copied!);
      expect(oldUrl.hash).toBe('#response-200-application-json');
      expect(oldUrl.searchParams.get('s-highlight')).toBe('failureOnly');
      cleanup();
      const props = makeResponseIdentityProps(['200', '非 200']);
      const target = responseTargets(locale, props).find(
        (item) => item.description === '非 200 unique detail',
      );
      const decodedUrl = new URL(oldUrl);
      decodedUrl.searchParams.set(
        'path',
        decodeURIComponent(oldUrl.searchParams.get('path')!),
      );
      const pathItems = JSON.parse(
        decodeURIComponent(oldUrl.searchParams.get('path')!),
      ) as { $ref: string; name: string; tabValues?: string[] }[];
      const perItemUrl = new URL(oldUrl);
      perItemUrl.searchParams.set(
        'path',
        pathItems
          .map((item) => encodeURIComponent(JSON.stringify(item)))
          .join('|'),
      );
      const delimiterUrl = new URL(oldUrl);
      delimiterUrl.searchParams.set(
        'path',
        pathItems
          .map((item) =>
            [item.name, item.$ref, ...(item.tabValues ?? [])].join('\0'),
          )
          .join('|'),
      );
      for (const url of [
        oldUrl.href,
        decodedUrl.href,
        perItemUrl.href,
        delimiterUrl.href,
        '/#' + short,
      ]) {
        window.history.replaceState({ marker: 'preserved' }, '', url);
        await act(async () => {
          render(<FumadocsOpenApiContent locale={locale} pageProps={props} />);
        });
        await waitFor(() => {
          expect(window.location.hash).toBe('#' + target.anchor);
          const current = document
            .getElementById(target.anchor)
            ?.closest('.openapi-schema-field-row');
          expect(current).toBeVisible();
          expect(current).toHaveTextContent('非 200 unique detail');
          expect(current).toHaveAttribute('data-openapi-schema-highlighted');
        });
        expect(window.history.state).toEqual({ marker: 'preserved' });
        cleanup();
      }
    } finally {
      if (descriptor) Object.defineProperty(navigator, 'clipboard', descriptor);
      else Reflect.deleteProperty(navigator, 'clipboard');
    }
  },
);

it.each(['zh-CN', 'en'])(
  'migrates unique legacy response field/header URLs and keeps history state in %s',
  async (locale) => {
    const props = makeResponseIdentityProps(['200', '非 200']);
    const old = responseTargets(locale, makeResponseIdentityProps(['非 200']));
    const current = responseTargets(locale, props);
    for (const description of [
      '非 200 unique detail',
      '非 200 unique header',
    ]) {
      const previous = old.find((item) => item.description === description);
      const target = current.find((item) => item.description === description);
      expect(previous).toBeTruthy();
      expect(target).toBeTruthy();
      expect(previous.anchor).not.toBe(target.anchor);
      window.history.replaceState(
        { marker: 'preserved' },
        '',
        '/?keep=1#' + previous.anchor,
      );
      await act(async () => {
        render(<FumadocsOpenApiContent locale={locale} pageProps={props} />);
      });
      await waitFor(() => {
        expect(window.location.hash).toBe('#' + target.anchor);
        const row = document
          .getElementById(target.anchor)
          ?.closest('.openapi-schema-field-row, .openapi-response-header-row');
        expect(row).toBeVisible();
        expect(row).toHaveTextContent(description);
        expect(row).toHaveAttribute('data-openapi-schema-highlighted');
      });
      expect(window.history.state).toEqual({ marker: 'preserved' });
      expect(window.location.search).toBe('?keep=1');
      cleanup();
    }
  },
);

it.each(['zh-CN', 'en'])(
  'keeps an existing canonical target instead of claiming its old ID for another response in %s',
  async (locale) => {
    const props = makeResponseIdentityProps(['200', '非 200']);
    const targets = responseTargets(locale, props);
    for (const description of ['200 field', '200 header']) {
      const target = targets.find((item) => item.description === description);
      window.history.replaceState(null, '', '/#' + target.anchor);
      await act(async () => {
        render(<FumadocsOpenApiContent locale={locale} pageProps={props} />);
      });
      await waitFor(() => {
        const row = document
          .getElementById(target.anchor)
          ?.closest('.openapi-schema-field-row, .openapi-response-header-row');
        expect(row).toBeVisible();
        expect(row).toHaveTextContent(description);
        expect(row).toHaveAttribute('data-openapi-schema-highlighted');
      });
      expect(window.location.hash).toBe('#' + target.anchor);
      cleanup();
    }
  },
);
it.each(['zh-CN', 'en'])(
  'opens the authored non-success response for its own field and header links in %s',
  async (locale) => {
    const $ = load(
      renderToStaticMarkup(
        <FumadocsOpenApiContent
          locale={locale}
          pageProps={responseIdentityProps}
        />,
      ),
    );
    const targets = $('script[data-openapi-search-targets]')
      .toArray()
      .flatMap((e) => JSON.parse($(e).text()));
    for (const description of [
      '非 200 field',
      '非 200 header',
      '非 2XX field',
    ]) {
      const target = targets.find((item) => item.description === description);
      expect(target).toBeTruthy();
      window.history.replaceState(null, '', '/#' + target.anchor);
      await act(async () => {
        render(
          <FumadocsOpenApiContent
            locale={locale}
            pageProps={responseIdentityProps}
          />,
        );
      });
      await waitFor(() => {
        const row = document
          .getElementById(target.anchor)
          ?.closest('.openapi-schema-field-row, .openapi-response-header-row');
        expect(row).toBeVisible();
        expect(row).toHaveTextContent(description);
        expect(row).toHaveAttribute('data-openapi-schema-highlighted');
      });
      cleanup();
    }
  },
);
it.each(['zh-CN', 'en'])(
  'reveals the exact inactive response/media/union field on fresh navigation in %s',
  async (locale) => {
    const $ = load(
      renderToStaticMarkup(
        <FumadocsOpenApiContent locale={locale} pageProps={variantProps} />,
      ),
    );
    const targets = $('script[data-openapi-search-targets]')
      .toArray()
      .flatMap((e) => JSON.parse($(e).text()));
    for (const description of [
      'Plain detail.',
      'Second branch.',
      'Error trace header.',
      'JSON request field.',
      'XML request field.',
      'Patch detail.',
    ]) {
      const target = targets.find((t) => t.description === description);
      expect(target).toBeTruthy();
      window.history.replaceState(null, '', '/#' + target.anchor);
      await act(async () => {
        render(
          <FumadocsOpenApiContent locale={locale} pageProps={variantProps} />,
        );
      });
      await waitFor(() => {
        const anchor = document.getElementById(target.anchor);
        const row = anchor?.closest(
          '.openapi-schema-field-row, .openapi-response-header-row',
        );
        expect(row).toBeVisible();
        expect(row, description).toHaveAttribute(
          'data-openapi-schema-highlighted',
        );
        expect(row).toHaveTextContent(description);
      });
      cleanup();
    }
  },
);
