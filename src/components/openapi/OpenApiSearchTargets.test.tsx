import {
  act,
  cleanup,
  fireEvent,
  render,
  waitFor,
} from '@testing-library/react';
import { load } from 'cheerio';
import type { OpenAPIPageProps } from 'fumadocs-openapi/ui';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, expect, it } from 'vitest';
import { DOCS_HASH_TARGET_EVENT } from '@/lib/docs-hash';
import { FumadocsOpenApiContent } from './FumadocsOpenApiContent';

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
                      settings: {
                        type: 'object',
                        properties: {
                          custom: {
                            type: 'string',
                            description: 'Unrelated setting.',
                          },
                        },
                      },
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

it.each(['zh-CN', 'en'])(
  'replays a canonical field target after router hydration without a native hashchange in %s',
  async (locale) => {
    const $ = load(
      renderToStaticMarkup(
        <FumadocsOpenApiContent locale={locale} pageProps={variantProps} />,
      ),
    );
    const target = $('script[data-openapi-search-targets]')
      .toArray()
      .flatMap((e) => JSON.parse($(e).text()))
      .find((t) => t.name === 'jsonOnly');
    await act(async () => {
      render(
        <FumadocsOpenApiContent locale={locale} pageProps={variantProps} />,
      );
    });
    await act(async () => {
      await new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      );
    });
    const settingsButton = () =>
      [...document.querySelectorAll('.openapi-schema-field-row')]
        .find((row) => row.querySelector('code')?.textContent === 'settings')
        ?.querySelector('button[aria-expanded]');
    fireEvent.click(settingsButton()!);
    expect(settingsButton()).toHaveAttribute('aria-expanded', 'true');
    const hash = '#' + target.anchor;
    window.history.replaceState(null, '', '/' + hash);
    await act(async () => {
      window.dispatchEvent(
        new CustomEvent(DOCS_HASH_TARGET_EVENT, { detail: { hash } }),
      );
    });
    await waitFor(() =>
      expect(
        document
          .getElementById(target.anchor)
          ?.closest('.openapi-schema-field-row'),
      ).toHaveAttribute('data-openapi-schema-highlighted'),
    );
    expect(window.location.hash).toBe(hash);
    expect(settingsButton()).toHaveAttribute('aria-expanded', 'true');
  },
);
