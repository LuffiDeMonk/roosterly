import http from 'node:http'
import { defineConfig, type Plugin } from 'vite'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { nitro } from 'nitro/vite'

function devApiProxy(): Plugin {
  return {
    name: 'dev-api-proxy',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (!req.url || !req.url.startsWith('/api')) {
          return next()
        }

        const forwardedHost = req.headers['x-forwarded-host'] || req.headers.host;
        const forwardedProto = req.headers['x-forwarded-proto'] || 'http';
        const options: http.RequestOptions = {
          hostname: '127.0.0.1',
          port: 5000,
          path: req.url,
          method: req.method,
          headers: {
            ...req.headers,
            ...(forwardedHost ? { 'x-forwarded-host': forwardedHost } : {}),
            'x-forwarded-proto': forwardedProto,
            host: '127.0.0.1:5000',
          },
        }

        const proxyReq = http.request(options, (proxyRes) => {
          res.writeHead(proxyRes.statusCode || 500, proxyRes.headers)
          proxyRes.pipe(res)
        })

        proxyReq.on('error', (err) => {
          console.error('[API Proxy Error]:', err.message)
          res.writeHead(502, { 'Content-Type': 'application/json' })
          res.end(
            JSON.stringify({
              error: 'Backend server unavailable on port 5000',
              details: err.message,
            })
          )
        })

        req.pipe(proxyReq)
      })
    },
  }
}

function locatorPlugin(): Plugin {
  return {
    name: 'vite-plugin-locator',
    enforce: 'pre',
    apply: 'serve',
    async transform(code, id) {
      const cleanId = id.split('?')[0]
      if (!cleanId.endsWith('.jsx') && !cleanId.endsWith('.tsx')) return null
      if (cleanId.includes('node_modules')) return null

      try {
        const babel = await import('@babel/core')
        const { parseExpression } = await import('@babel/parser')

        const locatorBabelPlugin = ({ types: t }: { types: typeof babel.types }) => ({
          visitor: {
            Program: {
              enter(p: any, state: any) {
                const rawFilename = (state.filename || state.file?.opts?.filename || '').replace(/\\/g, '/')
                const rawCwd = (state.cwd || process.cwd()).replace(/\\/g, '/')

                if (!rawFilename || rawFilename.includes('node_modules')) return

                const projectPath = rawCwd
                const filePath = rawFilename.startsWith(projectPath)
                  ? rawFilename.slice(projectPath.length)
                  : rawFilename
                const fullPath = projectPath + filePath

                const fileStorage: {
                  filePath: string
                  projectPath: string
                  expressions: any[]
                  styledDefinitions: any[]
                  components: any[]
                } = {
                  filePath,
                  projectPath,
                  expressions: [],
                  styledDefinitions: [],
                  components: [],
                }

                let currentWrappingComponentId: number | null = null

                function addExpression(expression: any) {
                  const exprId = fileStorage.expressions.length
                  fileStorage.expressions.push(expression)
                  return exprId
                }

                function addComponent(component: any) {
                  const compId = fileStorage.components.length
                  fileStorage.components.push(component)
                  return compId
                }

                p.traverse({
                  FunctionDeclaration: {
                    enter(fPath: any) {
                      if (!fPath.node?.id?.name || !fPath.node.loc) return
                      currentWrappingComponentId = addComponent({
                        name: fPath.node.id.name,
                        locString: `${fPath.node.loc.start.line}:${fPath.node.loc.start.column}`,
                        loc: fPath.node.loc,
                      })
                    },
                    exit() {
                      currentWrappingComponentId = null
                    },
                  },
                  VariableDeclarator: {
                    enter(vPath: any) {
                      const idNode = vPath.node?.id
                      const initNode = vPath.node?.init
                      if (!idNode || !initNode || !vPath.node.loc) return

                      if (
                        idNode.type === 'Identifier' &&
                        /^[A-Z]/.test(idNode.name) &&
                        (initNode.type === 'ArrowFunctionExpression' || initNode.type === 'FunctionExpression')
                      ) {
                        currentWrappingComponentId = addComponent({
                          name: idNode.name,
                          locString: `${vPath.node.loc.start.line}:${vPath.node.loc.start.column}`,
                          loc: vPath.node.loc,
                        })
                      }
                    },
                    exit(vPath: any) {
                      const idNode = vPath.node?.id
                      if (idNode?.type === 'Identifier' && /^[A-Z]/.test(idNode.name)) {
                        currentWrappingComponentId = null
                      }
                    },
                  },
                  JSXElement(jsxPath: any) {
                    const opening = jsxPath.node.openingElement
                    if (!opening || !jsxPath.node.loc) return

                    function getElName(el: any): string {
                      if (el.type === 'JSXIdentifier') return el.name
                      if (el.type === 'JSXMemberExpression') return getElName(el.object) + '.' + el.property.name
                      if (el.type === 'JSXNamespacedName') return el.namespace.name + '.' + el.name.name
                      return ''
                    }

                    const name = getElName(opening.name)
                    if (!name) return

                    const exprId = addExpression({
                      name,
                      loc: {
                        start: {
                          line: jsxPath.node.loc.start.line,
                          column: jsxPath.node.loc.start.column,
                          index: jsxPath.node.loc.start.index,
                        },
                        end: {
                          line: jsxPath.node.loc.end.line,
                          column: jsxPath.node.loc.end.column,
                          index: jsxPath.node.loc.end.index,
                        },
                      },
                      wrappingComponentId: currentWrappingComponentId,
                    })

                    const dataId = `${fullPath}::${exprId}`
                    opening.attributes.push(
                      t.jsxAttribute(
                        t.jsxIdentifier('data-locatorjs-id'),
                        t.jsxExpressionContainer(t.stringLiteral(dataId))
                      )
                    )
                  },
                })

                if (fileStorage.expressions.length > 0 || fileStorage.components.length > 0) {
                  const dataCode = JSON.stringify(fileStorage)
                  const insertCode = `(() => {
                    if (typeof window !== "undefined") {
                      window.__LOCATOR_DATA__ = window.__LOCATOR_DATA__ || {};
                      window.__LOCATOR_DATA__[${JSON.stringify(fullPath)}] = ${dataCode};
                    }
                  })()`
                  const insertAst = parseExpression(insertCode, { sourceType: 'script' })
                  p.node.body.push(t.expressionStatement(insertAst))
                }
              },
            },
          },
        })

        const normalizedFile = cleanId.replace(/\\/g, '/')
        const result = await babel.transformAsync(code, {
          filename: normalizedFile,
          sourceFileName: normalizedFile,
          plugins: [locatorBabelPlugin],
          parserOpts: {
            plugins: ['jsx', 'typescript'],
          },
          sourceMaps: true,
        })

        if (!result || !result.code) return null

        return {
          code: result.code,
          map: result.map,
        }
      } catch (err) {
        console.error('[locatorPlugin transform error]:', err)
        return null
      }
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  resolve: {
    tsconfigPaths: true,
  },
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:5000',
        changeOrigin: true,
      },
    },
  },
  plugins: [
    devApiProxy(),
    locatorPlugin(),
    tanstackStart(),
    nitro(),
    tailwindcss(),
    react(),
  ],
})
