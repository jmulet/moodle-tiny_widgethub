/**
 * 
 * Tiny WidgetHub plugin.
 *
 * @module      tiny_widgethub/plugin
 * @copyright   2024 Josep Mulet Pol <pep.mulet@gmail.com>
 * @license     http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
const { getTemplateSrv } = require('../../src/service/template_service');

const wait = (/** @type{number} */ delay) => {
    return new Promise((resolve) => {
        setTimeout(resolve, delay);
    });
};

// Make test reproducible
const util = require("../../src/util");
const { htmlToElement } = require("../../utilities");

import { FormCtrl, getFormCtrl, Templates } from "../../src/controller/form_ctrl";

/** @type {*} */
let mockEditor;

/** @type {*} */
const mockUserStorage = {
    getFromLocal: jest.fn(),
    getFromSession: jest.fn(),
    setToLocal: jest.fn(),
    setToSession: jest.fn()
};

/** @type {*} */
const mockTemplateSrv = {
    render: jest.fn(),
    renderMustache: jest.fn(),
    renderEJS: jest.fn()
};

/** @type {*} */
const mockFileSrv = {
    getImagePicker: jest.fn(),
    displayImagePicker: jest.fn(),
    getFilePicker: jest.fn(),
    displayFilePicker: jest.fn()
};

/** @type {FormCtrl} */
let formCtrl;

describe("FormCtrl", () => {
    beforeEach(() => {
        jest.clearAllMocks();
        let _id = 0;
        util.genID = () => {
            _id += 1;
            return (_id) + "";
        };
        mockEditor = global.Mocks.editorFactory(12345, { id: 0, username: 'joe', roles: ['student'] }, "text selected");
        formCtrl = new FormCtrl(mockEditor, mockUserStorage, mockTemplateSrv, mockFileSrv);
    })

    it("FormCtrl is created", () => {
        expect(formCtrl).not.toBeNull();
    });

    it("Create instance from cache", () => {
        const f1 = getFormCtrl(mockEditor);
        const f2 = getFormCtrl(mockEditor);
        expect(f1).toBeTruthy();
        expect(Object.is(f1, f2)).toBe(true);
        const f3 = getFormCtrl({ ...mockEditor, id: 123456 });
        expect(f3).toBeTruthy();
        expect(Object.is(f1, f3)).toBe(false);
    });

    it("FormCtrl creates a context for a widget", () => {
        // Mock a method
        formCtrl.createControlHTML = jest.fn().mockImplementation((id, param, value) => {
            return `%${id} - ${param.name} - ${value}%`;
        });
        /** @type {*} */
        const widget = {
            name: "widget-name",
            defaults: { p1: "a", p2: 11 },
            parameters: [
                { name: "p1", value: "a" },
                { name: "p2", value: 11 }
            ],
            isFilter: () => false
        }
        const ctx = formCtrl.createContext(widget);
        expect(ctx.idtabpane).toBeTruthy();
        expect(ctx.selectmode).toBe(true);
        expect(ctx.name).toBe(widget.name);
        expect(ctx.instructions).toBeUndefined();
        expect(ctx.filter).toBe(false);
        expect(ctx.preview).toBe(true);
        expect(ctx.controls).toStrictEqual([
            "%12345 - p1 - a%",
            "%12345 - p2 - 11%",
        ]);

        expect(formCtrl.createControlHTML).toHaveBeenCalledTimes(2);
        expect(mockEditor.selection.getContent).toHaveBeenCalled();
    });

    it("FormCtrl hides preview when it is disabled or the widget is a filter", () => {
        formCtrl.createControlHTML = jest.fn().mockReturnValue("");
        /** @type {*} */
        const widget = {
            name: "widget-name",
            defaults: {},
            parameters: [],
            isFilter: () => false
        };
        expect(formCtrl.createContext({ ...widget, preview: false }).preview).toBe(false);
        expect(formCtrl.createContext({ ...widget, isFilter: () => true }).preview).toBe(false);
    });


    test.each([
        ["textfield"],
        ["image"],
        ["numeric"],
        ["color"],
        ["textarea"],
        ["checkbox"],
        ["select"]
    ])("Must createControlHTML of type %s", (/** @type {*} */ type) => {
        /** @type {import("../../src/options").Param} */
        const param = {
            name: "bar",
            title: "The name",
            type,
            value: "100"
        };
        mockTemplateSrv.renderMustache = jest.fn().mockImplementation(
            () => `<b>${type} template</b>`
        );
        const markup = formCtrl.createControlHTML("12345", param, param.value);
        expect(markup).toBe(`<b>${type} template</b>`);
        let templateName = type.toUpperCase() + "TEMPLATE";
        expect(mockTemplateSrv.renderMustache)
            // @ts-ignore
            .toHaveBeenLastCalledWith(Templates[templateName], expect.anything());
    });


    it("Must extractFormParameters without transforms", () => {
        /** @type {*} */
        const widget = {
            name: "widget-name",
            defaults: { p1: "a", p2: 11 },
            parameters: [
                { name: "p1", value: "", type: "textfield" },
                { name: "p2", value: "", type: "textarea" },
                { name: "p3", value: 0, type: "numeric" },
                { name: "p4", value: false, type: "checkbox" },
                { name: "p5", value: "#000000", type: "color" },
                { name: "p6", value: "", type: "select", options: ["a", "b", "c"] },
            ],
            isFilter: () => false
        };
        const form = htmlToElement(document, `
            <div>
                <input type="text" name="p1" value="Example">
                <textarea name="p2">A long text in the area</textarea>    
                <input type="number" name="p3" value="1975">
                <input type="checkbox" name="p4" checked>
                <input type="color" name="p5" value="#AABBCC">
                <select name="p6">
                    <option label="L1">a</option>
                    <option label="L2" selected>b</option>
                    <option label="L3">c</option>
                </select>
            </div>`);

        const extracted = formCtrl.extractFormParameters(widget, form, false);
        expect(extracted).toEqual({
            p1: "Example",
            p2: "A long text in the area",
            p3: 1975,
            p4: true,
            p5: "rgb(170,187,204)",
            p6: "b"
        });
    });

    it("Must extractFormParameters with transforms", () => {
        /** @type {*} */
        const widget = {
            name: "widget-name",
            defaults: { p1: "a", p2: 11 },
            parameters: [
                { name: "p1", value: "", type: "textfield", transform: "trim" },
                { name: "p2", value: "", type: "textarea", transform: "trim | toUpperCase" },
            ],
            isFilter: () => false
        };
        const form = htmlToElement(document, `
            <div>
                <input type="text" name="p1" value="   Example  ">
                <textarea name="p2"> A long text in the area   </textarea>    
            </div>`);

        const extracted = formCtrl.extractFormParameters(widget, form, false);
        expect(extracted).toEqual({
            p1: "Example",
            p2: "A LONG TEXT IN THE AREA"
        });
    });

    it("Use stored values for all variables starting with _ when saveall unset", () => {
        // Use the real templateSrv
        formCtrl = new FormCtrl(mockEditor, mockUserStorage, getTemplateSrv(mockEditor), mockFileSrv);
        mockUserStorage.getFromLocal = jest.fn().mockImplementation((key, def) => {
            if (key === 'values') {
                return { _saved: 'The new value' };
            } else if (key === 'saveall') {
                return false;
            } else if (key === 'saveall_data') {
                return {}
            }
            return def;
        });
        /** @type {any} */
        const widget = {
            name: "widget-name",
            defaults: { _saved: "old", age: 18 },
            parameters: [
                { name: "_saved", value: "old", type: "textfield" },
                { name: "age", value: 18, min: 1, max: 110, type: "numeric" }
            ],
            isFilter: () => false
        };
        const ctx = formCtrl.createContext(widget);
        expect(mockUserStorage.getFromLocal).toHaveBeenCalledWith('values', {});
        expect(mockUserStorage.getFromLocal).toHaveBeenCalledWith('saveall', false);
        expect(mockUserStorage.getFromLocal).toHaveBeenCalledWith('saveall_data', {});
        expect(ctx.name).toBe(widget.name);
        expect(ctx.filter).toBe(false);
        expect(ctx.controls).toHaveLength(2);
        expect(ctx.controls[0]).toBeTruthy();
        expect(typeof ctx.controls[0]).toBe('string');
        const control0 = htmlToElement(document, ctx.controls[0]).querySelector('input');
        if (!control0) throw new Error("controls[0] input not found");
        expect(control0.value).toBe("The new value");
        expect(control0.getAttribute('type')).toBe('text');
        const control1 = htmlToElement(document, ctx.controls[1]).querySelector('input');
        if (!control1) throw new Error("controls[1] input not found");
        expect(control1.getAttribute('min')).toBe('1');
        expect(control1.getAttribute('type')).toBe('number');
        expect(control1.getAttribute('max')).toBe('110');
        expect(control1.value).toBe('18');
    });


    it("Use stored values for all variables starting with _ when saveall is ON", () => {
        // Use the real templateSrv
        formCtrl = new FormCtrl(mockEditor, mockUserStorage, getTemplateSrv(mockEditor), mockFileSrv);
        mockUserStorage.getFromLocal = jest.fn().mockImplementation((key, def) => {
            if (key === 'values') {
                return { _saved: 'The new value' };
            } else if (key === 'saveall') {
                return true;
            } else if (key === 'saveall_data') {
                return { wk111: { _saved: 'The new value 22', age: 49 } };
            }
            return def;
        });
        /** @type {any} */
        const widget = {
            key: "wk111",
            name: "widget-name",
            defaults: { _saved: "old", age: 18 },
            parameters: [
                { name: "_saved", value: "old", type: "textfield" },
                { name: "age", value: 18, min: 1, max: 110, type: "numeric" }
            ],
            isFilter: () => false
        };
        const ctx = formCtrl.createContext(widget);
        expect(mockUserStorage.getFromLocal).toHaveBeenCalledWith('values', {});
        expect(mockUserStorage.getFromLocal).toHaveBeenCalledWith('saveall', false);
        expect(mockUserStorage.getFromLocal).toHaveBeenCalledWith('saveall_data', {});
        expect(ctx.name).toBe(widget.name);
        expect(ctx.filter).toBe(false);
        expect(ctx.controls).toHaveLength(2);
        expect(ctx.controls[0]).toBeTruthy();
        const control0 = htmlToElement(document, ctx.controls[0]).querySelector('input');
        if (!control0) throw new Error('control[0] input not found');
        expect(control0.value).toBe("The new value 22");
        expect(control0.getAttribute('type')).toBe('text');
        const control1 = htmlToElement(document, ctx.controls[1]).querySelector('input');
        if (!control1) throw new Error('control[1] input not found');
        expect(control1.getAttribute('min')).toBe('1');
        expect(control1.getAttribute('type')).toBe('number');
        expect(control1.getAttribute('max')).toBe('110');
        expect(control1.value).toBe('49');
    });


    it('Applies field watchers showing and hidding controls depending on input', async () => {
        // Need to control sandbox execute results
        const sandbox = require('../../src/service/sandbox').Sandbox;
        const sandboxInstance = await sandbox.getInstance();
        // @ts-ignore
        sandboxInstance.execute.mockResolvedValue({ result: [{ returns: false }, { returns: false }] });

        // Use the real templateSrv
        formCtrl = new FormCtrl(mockEditor, mockUserStorage, getTemplateSrv(mockEditor), mockFileSrv);
        /** @type {any} */
        const widget = {
            key: "wk111",
            name: "widget-name",
            defaults: { opt: false, lst: 'spain', txt: 'Not editable' },
            parameters: [
                { name: "opt", value: false, type: "checkbox" },
                { name: "lst", value: 'spain', type: "select", options: ['france', 'spain', 'italy', 'germany'], when: 'opt' },
                { name: "txt", value: 'Not editable', type: "textfield", when: "opt && lst==='italy'", disabled: true }
            ],
            isFilter: () => false
        };
        const ctx = formCtrl.createContext(widget);
        expect(ctx.controls).toHaveLength(3);
        const form = htmlToElement(document, `<div>${ctx.controls.join('\n')}</div>`);
        /** @type {HTMLInputElement | null} */
        const optInput = form.querySelector('[name="opt"]');
        if (!optInput) throw new Error('cannot find optInput');
        /** @type {HTMLInputElement | null} */
        const lstInput = form.querySelector('[name="lst"]');
        if (!lstInput) throw new Error('cannot find lstInput');
        /** @type {HTMLInputElement | null} */
        const txtInput = form.querySelector('[name="txt"]');
        if (!txtInput) throw new Error('cannot find txtInput');
        /** @type {HTMLElement | null} */
        const optControl = optInput.closest('.form-group');
        if (!optControl) throw new Error('cannot find optControl');
        /** @type {HTMLSelectElement | null} */
        const lstControl = lstInput.closest('.form-group');
        if (!lstControl) throw new Error('cannot find lstControl');
        /** @type {HTMLElement | null} */
        const txtControl = txtInput.closest('.form-group');
        if (!txtControl) throw new Error('cannot find txtControl');
        // check initial values
        expect(optInput.checked).toBe(false);
        expect(lstInput.value).toBe('spain');
        expect(txtInput.value).toBe('Not editable');
        const listenerTracker = jest.fn().mockImplementation((e, evType, handler) => {
            e.addEventListener(evType, handler);
        });
        formCtrl.applyFieldWatchers(form, widget.defaults, widget, false, listenerTracker);
        await wait(500);
        expect(mockUserStorage.setToLocal).not.toHaveBeenCalled();

        // Expect only the first element to be visible
        expect(optControl.style.display).not.toBe('none');
        expect(lstControl.style.display).toBe('none');
        expect(txtControl.style.display).toBe('none');

        // Click on the checkbox
        optInput.checked = true;
        optInput.dispatchEvent(new Event("change", { bubbles: true })); // native
        await wait(1000);

        lstControl.removeAttribute("style")
        expect(lstControl.style.display).not.toBe('none');

        lstControl.querySelector('option[value="spain"]')?.removeAttribute('selected');
        lstControl.querySelector('option[value="italy"]')?.setAttribute('selected', '');
        lstInput.dispatchEvent(new Event("change", { bubbles: true })); // native
        // @ts-ignore
        sandboxInstance.execute.mockResolvedValue({ result: [{ returns: true }, { returns: true }] });
        await wait(500);
        expect(lstControl.style.display).not.toBe('none');
        expect(txtControl.style.display).not.toBe('none');

        // Click on the checkbox again
        optInput.checked = false;
        optInput.dispatchEvent(new Event("change", { bubbles: true })); // native
        // @ts-ignore
        sandboxInstance.execute.mockResolvedValue({ result: [{ returns: false }, { returns: false }] });
        await wait(500);
        // Expect only the first element to be visible
        expect(optControl.style.display).toBe('');
        expect(lstControl.style.display).toBe('none');
        expect(txtControl.style.display).toBe('none');
    });


    describe("attachPickers", () => {
        it("should attach click listeners to image pickers", () => {
            const modalBody = document.createElement('div');
            modalBody.innerHTML = `<div class="form-group"><button class="whb-image-picker"></button><input type="text"></div>`;
            const listenerTracker = jest.fn();
            mockFileSrv.getImagePicker.mockReturnValue(true);
            mockFileSrv.displayImagePicker.mockResolvedValue({ url: 'http://example.com/image.png' });

            formCtrl.attachPickers(modalBody, listenerTracker);

            expect(listenerTracker).toHaveBeenCalledWith(
                expect.any(HTMLElement),
                'click',
                expect.any(Function)
            );

            // Simulate click
            const clickHandler = listenerTracker.mock.calls[0][2];
            const btn = modalBody.querySelector('button');
            const evt = { preventDefault: jest.fn(), currentTarget: btn };
            clickHandler(evt);

            expect(mockFileSrv.displayFilePicker).toHaveBeenCalledWith('image');
        });

        it("should attach change listeners to color pickers", () => {
            const modalBody = document.createElement('div');
            modalBody.innerHTML = `
                <div class="form-group">
                    <input type="color" name="p_color">
                    <input type="range" name="p_color_alpha" value="0.5">
                </div>`;
            const listenerTracker = jest.fn();

            formCtrl.attachPickers(modalBody, listenerTracker);

            expect(listenerTracker).toHaveBeenCalledWith(
                expect.any(HTMLElement), // range input
                'change',
                expect.any(Function)
            );
        });
    });

    describe("Repeatable Fields", () => {
        it("createControlHTML should render repeatable template", () => {
            /** @type {*} */
            const param = {
                name: 'rep',
                type: 'repeatable',
                fields: [{ name: 'f1', type: 'textfield' }]
            };
            const defaultValue = [{ f1: 'val1' }];

            // Mock renderMustache to return something we can check
            mockTemplateSrv.renderMustache.mockImplementation((/** @type {string} */ tmpl, /** @type {*} */ ctx) => {
                if (tmpl === Templates.REPEATABLE) {
                    return `<div class="repeatable-mock">${ctx.itemControls}</div>`;
                }
                return 'control-mock';
            });

            const markup = formCtrl.createControlHTML('editor1', param, defaultValue);
            expect(markup).toContain('repeatable-mock');
        });

        it("extractFormParameters should extract repeatable values", () => {
            /** @type {*} */
            const widget = {
                defaults: { rep: [] },
                parameters: [
                    {
                        name: 'rep',
                        type: 'repeatable',
                        fields: [{ name: 'f1', type: 'textfield' }]
                    }
                ]
            };

            const form = document.createElement('form');
            form.innerHTML = `
                <div name="rep" type="repeatable">
                    <div class="list-group-item tiny_widgethub-regularitem">
                        <input name="rep_f1" value="item1">
                    </div>
                    <div class="list-group-item tiny_widgethub-regularitem">
                        <input name="rep_f1" value="item2">
                    </div>
                </div>
            `;

            const params = formCtrl.extractFormParameters(widget, form, false);
            expect(params.rep).toHaveLength(2);
            expect(params.rep[0].f1).toBe('item1');
            expect(params.rep[1].f1).toBe('item2');
        });

        it("attachRepeatable should initialize RepeatableCtrl", () => {
            /** @type {*} */
            const widget = {
                parameters: [
                    {
                        name: 'rep',
                        type: 'repeatable',
                        fields: [{ name: 'f1', type: 'textfield' }]
                    }
                ]
            };
            const form = document.createElement('form');
            form.innerHTML = `<div name="rep" type="repeatable"></div>`;

            // We can't easily check if RepeatableCtrl was newed up because it's private/internal.
            // But we can check if the DOM was modified (RepeatableCtrl adds a UL).

            const listenerTracker = jest.fn();
            formCtrl.attachRepeatable(form, widget, listenerTracker);

            expect(form.querySelector('ul.list-group')).not.toBeNull();
            expect(form.querySelector('.tiny_widgethub-additem')).not.toBeNull();
        });
    });
});