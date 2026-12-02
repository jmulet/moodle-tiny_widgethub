// This file is part of Moodle - http://moodle.org/
//
// Moodle is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.
//
// Moodle is distributed in the hope that it will be useful,
// but WITHOUT ANY WARRANTY; without even the implied warranty of
// MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
// GNU General Public License for more details.
//
// You should have received a copy of the GNU General Public License
// along with Moodle.  If not, see <http://www.gnu.org/licenses/>.

/**
 * Tiny WidgetHub plugin.
 *
 * Preview rendering strategy. Widget previews are always sandboxed inside an
 * iframe, so no untrusted markup is inserted into the parent DOM.
 *
 * @module      tiny_widgethub/extension/previewstrategy
 * @copyright   2026 Josep Mulet Pol <pep.mulet@gmail.com>
 * @license     http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

/**
 * @typedef {Object} PreviewRenderOptions
 * @property {string} [stylesheet] - URL of the stylesheet to inject into the iframe.
 * @property {string} [fontCss] - Inlined font CSS used by the sandboxed iframe.
 * @property {string} [language] - Language code of the preview document.
 * @property {string} [theme] - Bootstrap theme name (data-bs-theme).
 * @property {string} [bodyClass] - Extra class(es) applied to the preview body.
 * @property {string} [height] - CSS height of the preview area.
 */

/**
 * @typedef {Object} PreviewStrategy
 * @property {(container: HTMLElement, html: string, options?: PreviewRenderOptions) => (void | Promise<void>)} render
 */

/**
 * Renders the preview inside a sandboxed iframe.
 */
export class IframePreviewStrategy {
    /**
     * @param {HTMLElement} container
     * @param {string} html
     * @param {PreviewRenderOptions} [options]
     */
    render(container, html, options = {}) {
        /** @type {HTMLIFrameElement | null} */
        let iframe = container.querySelector('iframe');
        if (!iframe) {
            container.replaceChildren();
            iframe = document.createElement('iframe');
            container.appendChild(iframe);
        }
        iframe.setAttribute('sandbox', 'allow-scripts');
        iframe.style.border = 'none';
        iframe.style.width = '100%';
        iframe.style.height = options.height ?? '150px';

        const themeAttrs = options.theme
            ? ` data-bs-theme="${options.theme}" data-colourmode="${options.theme}"`
            : '';
        const stylesheet = options.stylesheet
            ? `<link rel="stylesheet" href="${options.stylesheet}">`
            : '';
        const fontCss = options.fontCss ? `<style>${options.fontCss}</style>` : '';
        const bodyClass = options.bodyClass ? ` class="${options.bodyClass}"` : '';
        const lang = options.language ?? '';

        iframe.srcdoc = `<!DOCTYPE html>
<html${themeAttrs} lang="${lang}">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <base href="about:srcdoc">
    ${stylesheet}
    ${fontCss}
</head>
<body${bodyClass}>
    ${html}
</body>
</html>`;
    }
}

/** @type {IframePreviewStrategy} */
const _iframePreviewStrategy = new IframePreviewStrategy();

/**
 * Returns the iframe preview strategy.
 * @returns {PreviewStrategy}
 */
export function getPreviewStrategy() {
    return _iframePreviewStrategy;
}
