
/**
 *
 * Tiny WidgetHub plugin.
 *
 * @module      tiny_widgethub/plugin
 * @copyright   2024 Josep Mulet Pol <pep.mulet@gmail.com>
 * @license     http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import jQuery from 'jquery';

const { WidgetParamsCtrl, getWidgetParamsFactory } = require("../../src/controller/widgetparams_ctrl");

/** @type {*} */
let mockEditor;

/** @type {*} */
const mockUserStorage = {
    getFromLocal: jest.fn(),
    getFromSession: jest.fn(),
    getRecentUsed: jest.fn(),
    setToSession: jest.fn()
};

/** @type {*} */
const mockTemplateSrv = {
    render: jest.fn(),
    renderMustache: jest.fn(),
};

/** @type {*} */
const mockFileSrv = {
    getImagePicker: jest.fn(),
    displayImagePicker: jest.fn()
};

/** @type {*} */
const mockFilterSrv = {
    applyWidgetFilter: jest.fn()
};
/** @type {*} */
const mockFormCtrl = {};


/** @type {*} */
const widget = {
    key: 'k1',
    name: "widget-name",
    template: "template definition",
    preview: { template: "template definition", engine: undefined, custom: false },
    defaults: { p1: "a", p2: 11 },
    insertquery: ".ins-point",
    parameters: [
        { name: "p1", value: "", type: "textfield" },
        { name: "p2", value: "", type: "textarea" },
        { name: "p3", value: 0, type: "numeric" },
        { name: "p4", value: false, type: "checkbox" },
        { name: "p5", value: "#000000", type: "color" },
        { name: "p6", value: "", type: "select", options: ["a", "b", "c"] },
    ],
    isFilter: () => false,
    prop: () => undefined
};

const mockApplyWidgetFilter = jest.fn();

/** @type {WidgetParamsCtrl} */
let widgetParamsCtrl;

/** @type {*} */
let docSpy;

describe("WidgetParamsCtrl Suite I", () => {

    beforeEach(() => {
        jest.clearAllMocks();
        mockEditor = global.Mocks.editorFactory();
        docSpy = jest.spyOn(document, 'createElement');
        widgetParamsCtrl = new WidgetParamsCtrl(mockEditor, mockUserStorage, mockTemplateSrv, Mocks.modalSrv, mockFormCtrl, mockFilterSrv, widget);
    })

    it("It must create", () => {
        expect(widgetParamsCtrl).toBeTruthy();
    });

    it("It must create every time, no cache here", () => {
        const c1 = getWidgetParamsFactory(mockEditor);
        const c2 = getWidgetParamsFactory(mockEditor);
        expect(c1).toBeTruthy();
        expect(typeof c1).toBe("function");
        expect(Object.is(c1, c2)).toBe(false);

        // The factory always creates new objects
        const inst1 = c1(widget);
        const inst2 = c1(widget);
        expect(inst1).toBeTruthy();
        expect(Object.is(inst1, inst2)).toBe(false);
    });

    it("It must insert the widget given the context from the form", async () => {
        // Set a mock for the recently used widgets
        mockUserStorage.getRecentUsed = jest.fn().mockImplementation(() => {
            return [{ key: "awesome", p: { bar: 'some' } }]
        });

        const ctx = {
            p1: 'P1',
            p2: false,
            p3: '#FF00AA'
        };

        const json = JSON.stringify([
            { key: 'k1', p: { ...ctx } },
            { key: "awesome", p: { bar: 'some' } }
        ]);

        // Mock the generateInterpolated function
        const spy = jest.spyOn(widgetParamsCtrl, 'generateInterpolatedCode');
        spy.mockResolvedValue("<p>...</p>");

        await widgetParamsCtrl.insertWidget(ctx);
        expect(spy).toHaveBeenCalledWith(ctx);
        expect(mockUserStorage.setToSession).toHaveBeenCalledWith('recent', json, true);
        expect(mockEditor.insertContent).toHaveBeenCalledWith('<p>...</p>');
        expect(mockEditor.focus).toHaveBeenCalled();
    });

    it('Must geenrate the preview', async () => {
        const body = jQuery('<div><div id="tab_0"></div><div id="tab_1"><iframe></iframe></div></div>');
        // @ts-ignore
        widgetParamsCtrl.modal = {
            body
        };
        widgetParamsCtrl.generateInterpolatedCode = jest.fn().mockResolvedValue("<p>The content goes here!</p>");
        const ctxFromDialogue = { p: 123, k: 'ku1' };

        await widgetParamsCtrl.updatePreview('tab', ctxFromDialogue);
        expect(widgetParamsCtrl.generateInterpolatedCode).toHaveBeenCalledWith(ctxFromDialogue);
        expect(body.find('#tab_1 iframe').prop('srcdoc')).toContain('The content goes here!');
    });

    it('Must render the preview with the custom preview template and engine', async () => {
        widgetParamsCtrl.widget = {
            ...widget,
            preview: { template: '<p>{{p1}}</p>', engine: 'ejs', custom: true }
        };
        mockTemplateSrv.render = jest.fn().mockResolvedValue('<p>Custom preview</p>');
        const ctx = { p1: 'value' };
        const preview = await widgetParamsCtrl.renderPreview(ctx);
        expect(mockTemplateSrv.render).toHaveBeenCalledWith(
            '<p>{{p1}}</p>',
            expect.objectContaining({ p1: 'value' }),
            undefined,
            'ejs'
        );
        expect(preview).toBe('<p>Custom preview</p>');
    });

    it('Must use the custom preview template in the preview tab', async () => {
        const body = jQuery('<div><div id="tab_0"></div><div id="tab_1"><iframe></iframe></div></div>');
        // @ts-ignore
        widgetParamsCtrl.modal = { body };
        widgetParamsCtrl.widget = {
            ...widget,
            preview: { template: '<p>Custom preview</p>', engine: undefined, custom: true }
        };
        widgetParamsCtrl.renderPreview = jest.fn().mockResolvedValue('<p>Custom preview output</p>');
        widgetParamsCtrl.generateInterpolatedCode = jest.fn();
        const ctxFromDialogue = { p: 123 };
        await widgetParamsCtrl.updatePreview('tab', ctxFromDialogue);
        expect(widgetParamsCtrl.renderPreview).toHaveBeenCalledWith(ctxFromDialogue);
        expect(widgetParamsCtrl.generateInterpolatedCode).not.toHaveBeenCalled();
        expect(body.find('#tab_1 iframe').prop('srcdoc')).toContain('Custom preview output');
    });

    it('Must not update the preview tab when preview is disabled', async () => {
        const body = jQuery('<div><div id="tab_1"><iframe></iframe></div></div>');
        // @ts-ignore
        widgetParamsCtrl.modal = { body };
        widgetParamsCtrl.widget = { ...widget, preview: null };
        widgetParamsCtrl.generateInterpolatedCode = jest.fn();
        widgetParamsCtrl.renderPreview = jest.fn();
        await widgetParamsCtrl.updatePreview('tab', {});
        expect(widgetParamsCtrl.generateInterpolatedCode).not.toHaveBeenCalled();
        expect(widgetParamsCtrl.renderPreview).not.toHaveBeenCalled();
    });

    it('Must generate the interpolated code (without selection) from the form context', async () => {
        // Without any selection
        widgetParamsCtrl.render = jest.fn().mockResolvedValue('<div class="alert"><div class="ins-point">1234-a</div></div>');
        const ctx = { p: 1234, a: 'a' };

        const txt = await widgetParamsCtrl.generateInterpolatedCode(ctx);
        expect(mockEditor.selection.getContent).toHaveBeenCalled();
        expect(docSpy).not.toHaveBeenCalled();
        expect(txt).toBe('<div class="alert"><div class="ins-point">1234-a</div></div>');
    });

    it('Must generate the interpolated code (with selection) from the form context', async () => {
        // With a selection
        mockEditor.selection.getContent = jest.fn().mockReturnValue('<p>Hi there!</p>');
        widgetParamsCtrl.render = jest.fn().mockResolvedValue('<div class="alert"><div class="ins-point"></div></div>');
        const ctx = { p: 1234, a: 'a' };

        const txt = await widgetParamsCtrl.generateInterpolatedCode(ctx);

        expect(mockEditor.selection.getContent).toHaveBeenCalled();
        expect(docSpy).toHaveBeenCalled();
        expect(txt).toBe('<div class="alert"><div class="ins-point"><p>Hi there!</p></div></div>')
    });

    it('Must generate the interpolated code (with selection & replacement) from the form context', async () => {
        // With a selection & replacement of node
        widget.insertquery = 'r!.ins-point';

        mockEditor.selection.getContent = jest.fn().mockReturnValue('<p>Hi there!</p>');
        const ctx = { p: 1234, a: 'a' };

        widgetParamsCtrl = new WidgetParamsCtrl(mockEditor, mockUserStorage, mockTemplateSrv, Mocks.modalSrv, mockFormCtrl, mockFilterSrv, widget);
        widgetParamsCtrl.render = jest.fn().mockResolvedValue('<div class="alert"><div class="ins-point"></div></div>');

        const txt = await widgetParamsCtrl.generateInterpolatedCode(ctx);

        expect(docSpy).toHaveBeenCalled();
        expect(mockEditor.selection.getContent).toHaveBeenCalled();
        expect(txt).toBe('<div class="alert"><p>Hi there!</p></div>')
    });

    it('Must render a template given a context', async () => {
        mockTemplateSrv.render = jest.fn().mockResolvedValue("template output");
        const ctx = { a: 'abc' };
        const txt = await widgetParamsCtrl.render(ctx);
        expect(widgetParamsCtrl.widget.template).toBe('template definition');
        expect(mockTemplateSrv.render).toHaveBeenCalledWith(widgetParamsCtrl.widget.template, expect.any(Object), undefined, undefined);
        expect(txt).toBe('template output');
    });


});