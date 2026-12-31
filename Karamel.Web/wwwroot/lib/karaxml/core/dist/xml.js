const limit = 1024 * 1024;
export const xmlns = 'http://www.w3.org/2000/xmlns/';
// Bound work before parsing. Only comments and CDATA can contain literal
// declaration-like markup. Leave XML well-formedness to the platform adapter.
function preflight(xml) {
    const declaration = xml.match(/^<\?xml[ \t\r\n][^?]*\?>/)?.[0] ?? '';
    if (declaration) {
        if (!/version\s*=\s*["']1\.0["']/.test(declaration))
            return 'UNSUPPORTED_XML';
        const encoding = declaration.match(/encoding\s*=\s*["']([^"']+)["']/)?.[1];
        if (encoding && encoding.toUpperCase() !== 'UTF-8')
            return 'UNSUPPORTED_XML';
    }
    let count = 0;
    let depth = 0;
    let cursor = declaration.length;
    while (cursor < xml.length) {
        const start = xml.indexOf('<', cursor);
        if (start < 0)
            break;
        if (++count > 20000)
            return 'XML_LIMIT';
        const comment = xml.startsWith('<!--', start);
        if (comment || xml.startsWith('<![CDATA[', start)) {
            const end = xml.indexOf(comment ? '-->' : ']]>', start + (comment ? 4 : 9));
            if (end < 0)
                return 'MALFORMED_XML';
            cursor = end + 3;
            continue;
        }
        const kind = xml[start + 1];
        if (kind === '!' || kind === '?')
            return 'UNSAFE_XML';
        let quote = '';
        cursor = start + 1;
        while (cursor < xml.length) {
            const c = xml[cursor++];
            if (c === '<')
                return 'MALFORMED_XML';
            if (quote) {
                if (c === quote)
                    quote = '';
            }
            else if (c === '"' || c === "'")
                quote = c;
            else if (c === '>')
                break;
        }
        if (kind === '/')
            depth--;
        else if (xml[cursor - 2] !== '/')
            depth++;
        if (depth > 32)
            return 'XML_LIMIT';
    }
    return undefined;
}
export function decodeXml(source, read) {
    const fail = (code) => ({
        ok: false,
        error: { stage: 'xml', code, path: '/' },
    });
    if (source.length > limit || new TextEncoder().encode(source).length > limit)
        return fail('XML_LIMIT');
    const xml = source.replace(/^\uFEFF/, '');
    const error = preflight(xml);
    if (error)
        return fail(error);
    try {
        const root = read(xml);
        if (!root)
            return fail('MALFORMED_XML');
        return { ok: true, value: root };
    }
    catch {
        return fail('MALFORMED_XML');
    }
}
