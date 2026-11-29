/**
 *
 * Tiny WidgetHub plugin.
 *
 * @module      tiny_widgethub/plugin
 * @copyright   2024 Josep Mulet Pol <pep.mulet@gmail.com>
 * @license     http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
// Mock virtual modules 
const Common = require('../../src/common');
const { addRequires, cleanUnusedRequires } = require('../../src/extension/dependencies');
const { _resetCacheForTesting } = require('../../utilities');
const JSAREACLASSNAME = Common.default.jsAreaClassname;
const jsareaSelector = `div.${JSAREACLASSNAME}`;

/** @type {any} */
const widget1 = {
    key: 'w1',
    selectors: 'div.w1',
    requires: "https://site.org/w1.js"
};
/** @type {any} */
const widget2 = {
    key: 'w2',
    selectors: ['[role="img"]', 'img'],
    requires: " https://s3.site.org/assets/w2.js  "
};
/** @type {any} */
const widget3 = {
    key: 'w3',
    selectors: ['div[data-prop="w3"]'],
    requires: { url: " https://google.net/w3.min.js  " }
};
/** @type {any} */
const widget4 = {
    key: 'w4',
    parameters: [{ key: 'a', value: 11 }],
    selectors: 'div[data-prop="w4"]',
    requires: 'https://google.net/w4.min.js | div[data-prop="w4"].active'
};
/** @type {any} */
const widget5 = {
    key: 'w5',
    parameters: [{ key: 'a', value: 11 }],
    selectors: 'div[data-prop="w5"]',
    requires: { url: 'https://google.net/w5.min.js', query: 'div[data-prop="w5"].active' }
};
/** @type {any[]} */
const rawWidgets = [widget1, widget2, widget3, widget4, widget5];

/**
 * 
 * @param {string} html 
 * @returns {*}
 */
const createEditor = (html) => {
    const editor = global.Mocks.editorFactory();
    editor.setContent(html);
    return editor;
};

describe('dependencies', () => {
    beforeAll(() => {
        jest.clearAllMocks();
    });

    beforeEach(async () => {
        await _resetCacheForTesting({ widgetList: rawWidgets });
    });

    it('addRequires on empty document does not modify it', () => {
        const editor = createEditor('<p>empty</p>');
        expect(addRequires(editor, undefined)).toBe(0);
        expect(editor.getBody().innerHTML).toBe('<p>empty</p>');
    });

    it('addRequires on document with empty area, removes the area', () => {
        const editor = createEditor('<p>empty</p><div class="' + JSAREACLASSNAME + '"></div>');
        expect(addRequires(editor, undefined)).toBe(0);
        expect(editor.getBody().querySelector(jsareaSelector)).toBeFalsy();
    });

    it('cleanUnusedRequires on document with empty area, removes the area', () => {
        const editor = createEditor('<p>empty</p><div class="' + JSAREACLASSNAME + '"></div>');
        expect(editor.getBody().innerHTML).toBe('<p>empty</p><div class="' + JSAREACLASSNAME + '"></div>');
        expect(cleanUnusedRequires(editor)).toBe(1);
        expect(editor.getBody().querySelector(jsareaSelector)).toBeFalsy();
    });

    it('addRequires on document with populated area, removes the area', () => {
        const editor = createEditor('<p>empty</p><div class="' + JSAREACLASSNAME + '"><script src="https://site.com/sd/programacio.min.js"></script></div>');
        expect(addRequires(editor, undefined)).toBe(0);
        expect(editor.getBody().querySelector(jsareaSelector)).toBeFalsy();
    });

    it('cleanUnusedRequires on document with populated area and no snippet, removes the area', () => {
        const editor = createEditor('<p>empty</p><div class="' + JSAREACLASSNAME + '"><script src="https://site.com/sd/programacio.min.js"></script></div>');
        expect(cleanUnusedRequires(editor)).not.toBe(0);
        expect(editor.getBody().querySelector(jsareaSelector)).toBeFalsy();
    });

    it('addRequires on document, includes the area and script', () => {
        const editor = createEditor('<div role="img"><img src="https://site.es/img.png"/></div>');
        expect(addRequires(editor, undefined)).not.toBe(0);
        expect(editor.getBody().querySelector(jsareaSelector)).toBeTruthy();
        expect(editor.dom.create).toHaveBeenCalledTimes(3);
        expect(editor.getBody().querySelectorAll(jsareaSelector + ' script')).toHaveLength(1);
        expect(editor.getBody().querySelectorAll(jsareaSelector + ' script')[0].src).toBe(widget2.requires.trim());
    });

    it('addRequires adds multiple scripts for multiple matching widgets', () => {
        const editor = createEditor('<div class="w1"></div><div data-prop="w3"></div>');
        const added = addRequires(editor, undefined);
        expect(added).toBe(2);

        const scripts = editor.getBody().querySelectorAll(jsareaSelector + ' script');
        expect(scripts).toHaveLength(2);
        expect([...scripts].map(s => s.src)).toEqual(expect.arrayContaining([widget1.requires.trim(), widget3.requires.url.trim()]));
    });

    it('addRequires does not add widget dependency when conditional is not meet (using string | notation for condition)', () => {
        const editor = createEditor('<div data-prop="w4"></div>');
        const added = addRequires(editor, undefined);
        expect(added).toBe(0);

        const scripts = editor.getBody().querySelectorAll(jsareaSelector + ' script');
        expect(scripts).toHaveLength(0);
    });

    it('addRequires adds widget dependency when conditional is meet (using string | notation for condition)', () => {
        const editor = createEditor('<div data-prop="w4" class="w4 active"></div>');
        const added = addRequires(editor, undefined);
        expect(added).toBe(1);

        const scripts = editor.getBody().querySelectorAll(jsareaSelector + ' script');
        expect(scripts).toHaveLength(1);
        expect([...scripts].map(s => s.src)).toEqual(expect.arrayContaining(['https://google.net/w4.min.js']));
    });

    it('addRequires does not add widget dependency when conditional is not meet (using object notation for condition)', () => {
        const editor = createEditor('<div data-prop="w5"></div>');
        const added = addRequires(editor, undefined);
        expect(added).toBe(0);

        const scripts = editor.getBody().querySelectorAll(jsareaSelector + ' script');
        expect(scripts).toHaveLength(0);
    });

    it('addRequires adds widget dependency when conditional is met (using object notation for condition)', () => {
        const editor = createEditor('<div data-prop="w5" class="w5 active"></div>');
        const added = addRequires(editor, undefined);
        expect(added).toBe(1);

        const scripts = editor.getBody().querySelectorAll(jsareaSelector + ' script');
        expect(scripts).toHaveLength(1);
        expect([...scripts].map(s => s.src)).toEqual(expect.arrayContaining(['https://google.net/w5.min.js']));
    });

    it('cleanUnusedRequires removes widget dependency when condition is not met (using object notation for condition)', () => {
        const editor = createEditor('<div data-prop="w5" class="w5"></div><div class="' + JSAREACLASSNAME + '"><script src="https://google.net/w5.min.js"></script></div>');
        const changes = cleanUnusedRequires(editor);
        expect(changes).toBeGreaterThan(0);

        const scripts = editor.getBody().querySelectorAll(jsareaSelector + ' script');
        expect(scripts).toHaveLength(0);
    });

    it('addRequires with unmatched content removes jsarea if it exists', () => {
        const editor = createEditor('<p>unrelated</p><div class="' + JSAREACLASSNAME + '"><script src="something.js"></script></div>');
        expect(addRequires(editor, undefined)).toBe(0);
        expect(editor.getBody().querySelector(jsareaSelector)).toBeFalsy();
    });

    it('cleanUnusedRequires removes unused scripts but retains used ones', () => {
        const html = `
        <div class="w1"></div>
        <div class="${JSAREACLASSNAME}">
            <script src="${widget1.requires}"></script>
            <script src="${widget2.requires}"></script>
        </div>`;
        const editor = createEditor(html);

        const removed = cleanUnusedRequires(editor);
        expect(removed).toBe(1); // one script removed

        const scripts = editor.getBody().querySelectorAll(jsareaSelector + ' script');
        expect(scripts).toHaveLength(1);
        expect(scripts[0].src).toBe(widget1.requires);
    });

    it('addRequires does not add duplicate scripts if already present', () => {
        const html = `
        <div class="w1"></div>
        <div class="${JSAREACLASSNAME}">
            <script src="${widget1.requires}"></script>
        </div>`;
        const editor = createEditor(html);

        const added = addRequires(editor, undefined);
        expect(added).toBe(0); // no new script added

        const scripts = editor.getBody().querySelectorAll(jsareaSelector + ' script');
        expect(scripts).toHaveLength(1);
        expect(scripts[0].src).toBe(widget1.requires);
    });

    it('addRequires detects widgets with array and string selectors correctly', () => {
        const editor = createEditor('<div class="w1"></div>\n<p role="img"><img src="/img.png"/></p>');
        const added = addRequires(editor, undefined);
        expect(added).toBe(2);

        const scripts = editor.getBody().querySelectorAll(jsareaSelector + ' script');
        expect([...scripts].map(s => s.src)).toEqual(expect.arrayContaining([widget1.requires.trim(), widget2.requires.trim()]));
    });

    it('addRequires adds multiple scripts for multiple matching widgets', () => {
        const editor = createEditor('<div class="w1"></div><div data-prop="w3"></div>');
        const added = addRequires(editor, undefined);
        expect(added).toBe(2);

        const scripts = editor.getBody().querySelectorAll(jsareaSelector + ' script');
        expect(scripts).toHaveLength(2);
        expect([...scripts].map(s => s.src)).toEqual(expect.arrayContaining([widget1.requires, widget3.requires.url.trim()]));
    });

    it('addRequires with unmatched content removes jsarea if it exists', () => {
        const editor = createEditor('<p>unrelated</p><div class="' + JSAREACLASSNAME + '"><script src="something.js"></script></div>');
        expect(addRequires(editor, undefined)).toBe(0);
        expect(editor.getBody().querySelector(jsareaSelector)).toBeFalsy();
    });

    it('cleanUnusedRequires removes unused scripts but retains used ones', () => {
        const html = `
        <div class="w1"></div>
        <div class="${JSAREACLASSNAME}">
            <script src="${widget1.requires}"></script>
            <script src="${widget2.requires}"></script>
        </div>`;
        const editor = createEditor(html);

        const removed = cleanUnusedRequires(editor);
        expect(removed).toBe(1);

        const scripts = editor.getBody().querySelectorAll(jsareaSelector + ' script');
        expect(scripts).toHaveLength(1);
        expect(scripts[0].src).toBe(widget1.requires);
    });

    it('addRequires does not add duplicate scripts if already present', () => {
        const html = `
        <div class="w1"></div>
        <div class="${JSAREACLASSNAME}">
            <script src="${widget1.requires}"></script>
        </div>`;
        const editor = createEditor(html);

        const added = addRequires(editor, undefined);
        expect(added).toBe(0);

        const scripts = editor.getBody().querySelectorAll(jsareaSelector + ' script');
        expect(scripts).toHaveLength(1);
    });

    it('addRequires detects widgets with array and string selectors correctly', () => {
        const editor = createEditor('<div class="w1"></div><div role="img"><img src="/img.png"/></div>');
        const added = addRequires(editor, undefined);
        expect(added).toBe(2);

        const scripts = editor.getBody().querySelectorAll(jsareaSelector + ' script');
        expect([...scripts].map(s => s.src)).toEqual(expect.arrayContaining([widget1.requires.trim(), widget2.requires.trim()]));
    });

    it('addRequires updates existing jsarea to include only missing required scripts', () => {
        const html = `
        <div class="w1"></div><div data-prop="w3"></div>
        <div class="${JSAREACLASSNAME}">
            <script src="${widget1.requires}"></script>
        </div>`;
        const editor = createEditor(html);

        const added = addRequires(editor, undefined);
        expect(added).toBe(1);

        const scripts = editor.getBody().querySelectorAll(jsareaSelector + ' script');
        expect(scripts).toHaveLength(2);
        expect([...scripts].map(s => s.src)).toEqual(expect.arrayContaining([widget1.requires, widget3.requires.url.trim()]));
    });

    it('addRequires ignores widgets without a "selectors" field', async () => {
        const badWidget = { key: 'w4', requires: 'https://p.es/q.js' };
        const editor = createEditor('<div class="w1"></div><div class="w4"></div>');

        await _resetCacheForTesting({ widgetList: [widget1, badWidget] });

        const added = addRequires(editor, undefined);
        expect(added).toBe(1);
    });

    it('cleanUnusedRequires removes entire jsarea when no scripts are needed', () => {
        const html = `
        <div><p>no matching widgets</p></div>
        <div class="${JSAREACLASSNAME}">
            <script src="${widget2.requires}"></script>
        </div>`;
        const editor = createEditor(html);

        const removed = cleanUnusedRequires(editor);
        expect(removed).toBeGreaterThan(0);
        expect(editor.getBody().querySelector(jsareaSelector)).toBeNull();
    });

    it('cleanUnusedRequires skips malformed script tags safely', () => {
        const html = `
        <div class="' + JSAREACLASSNAME + '">
            <script></script>
            <script src="bad-url"></script>
        </div>`;
        const editor = createEditor(html);

        expect(() => cleanUnusedRequires(editor)).not.toThrow();
        expect(editor.getBody().querySelector(jsareaSelector)).toBeFalsy();
    });

    it('addRequires does not add script for non-matching widget selector', () => {
        const editor = createEditor('<div class="unrelated"></div>');
        const added = addRequires(editor, undefined);
        expect(added).toBe(0);
        expect(editor.getBody().querySelector(jsareaSelector)).toBeNull();
    });

    it('cleanUnusedRequires keeps shared script when another widget with same require matches', () => {
        const sharedUrl = 'https://iedib.net/assets/sd/images.min.js';
        /** @type {any} */
        const wFigure = {
            key: 'ib-imatge',
            selectors: 'div.iedib-figura',
            requires: { url: sharedUrl, query: 'div.iedib-figura[data-snptd]' }
        };
        /** @type {any} */
        const wGrid = {
            key: 'ib-imatge-grid',
            selectors: 'table.iedib-imggrid',
            requires: { url: sharedUrl, query: 'table.iedib-imggrid[data-snptd]' }
        };
        const editor = createEditor(
            '<div class="iedib-figura" data-snptd="1"></div>' +
            '<div class="' + JSAREACLASSNAME + '"><script src="' + sharedUrl + '"></script></div>'
        );
        expect(cleanUnusedRequires(editor, [wGrid, wFigure])).toBe(0);
        const scripts = editor.getBody().querySelectorAll(jsareaSelector + ' script');
        expect(scripts).toHaveLength(1);
        expect(scripts[0].src).toBe(sharedUrl);
    });


});
