import {
    IframePreviewStrategy,
    getPreviewStrategy,
} from "../../src/controller/previewstrategy";

describe("previewstrategy", () => {
    it("returns an iframe preview strategy", () => {
        expect(getPreviewStrategy()).toBeInstanceOf(IframePreviewStrategy);
        expect(getPreviewStrategy()).toBe(getPreviewStrategy());
    });

    it("renders a sandboxed document", () => {
        const container = document.createElement("div");

        getPreviewStrategy().render(container, "<p>Hello</p>", {
            stylesheet: "https://example.com/styles.css",
            fontCss: "@font-face {font-family: Test;}",
            language: "en",
            theme: "dark",
            height: "200px",
        });

        /** @type {HTMLIFrameElement | null} */
        const iframe = container.querySelector("iframe");
        expect(iframe).not.toBeNull();
        if (iframe) {
            expect(iframe.getAttribute("sandbox")).toBe("allow-scripts");
            expect(iframe.style.height).toBe("200px");
            expect(iframe.srcdoc).toContain("<p>Hello</p>");
            expect(iframe.srcdoc).toContain("https://example.com/styles.css");
            expect(iframe.srcdoc).toContain("@font-face");
            expect(iframe.srcdoc).toContain('data-bs-theme="dark"');
            expect(iframe.srcdoc).toContain('lang="en"');
        }
    });

    it("reuses an existing iframe instead of creating a new one", () => {
        const container = document.createElement("div");
        const iframe = document.createElement("iframe");
        container.appendChild(iframe);

        new IframePreviewStrategy().render(container, "<p>First</p>");
        new IframePreviewStrategy().render(container, "<p>Second</p>");

        expect(container.querySelectorAll("iframe")).toHaveLength(1);
        expect(iframe.srcdoc).toContain("<p>Second</p>");
    });
});
