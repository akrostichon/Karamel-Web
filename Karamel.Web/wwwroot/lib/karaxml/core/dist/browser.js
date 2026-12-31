import { decodeXml, xmlns } from "./xml.js";
import { validate } from "./validate.js";
export function decode(xml) {
    return decodeXml(xml, (source) => {
        const doc = new DOMParser().parseFromString(source, 'application/xml');
        return Array.from(doc.getElementsByTagNameNS('*', 'parsererror')).some((element) => element.namespaceURI === 'http://www.mozilla.org/newlayout/xml/parsererror.xml' ||
            element.namespaceURI === 'http://www.w3.org/1999/xhtml')
            ? null
            : copy(doc.documentElement);
    });
}
export function parse(xml, durationMs) {
    const decoded = decode(xml);
    return decoded.ok ? validate(decoded.value, durationMs) : decoded;
}
function copy(element) {
    const attributes = Object.create(null);
    for (const attr of element.attributes) {
        if (attr.namespaceURI !== xmlns)
            attributes[attr.name] = attr.value;
    }
    const children = [];
    let text = '';
    for (const child of element.childNodes) {
        if (child instanceof Element)
            children.push(copy(child));
        if (child.nodeType === Node.TEXT_NODE || child.nodeType === Node.CDATA_SECTION_NODE) {
            text += child.nodeValue;
        }
    }
    return { name: element.localName, namespace: element.namespaceURI, attributes, children, text };
}
