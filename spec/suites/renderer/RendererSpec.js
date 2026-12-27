import {Canvas, Circle, CircleMarker, FeatureGroup, LeafletMap, SVG} from 'leaflet';
import sinon from 'sinon';
import {createContainer, removeMapContainer} from '../SpecHelper.js';

describe('Renderer', () => {
	let container, map;

	beforeEach(() => {
		container = createContainer();
	});

	afterEach(() => {
		removeMapContainer(map, container);
	});

	describe('when removed and added again', () => {
		// moves a path and zooms the map while the renderer is off the map
		async function toggle(renderer) {
			map = new LeafletMap(container).setView([0, 0], 6);
			const path = new CircleMarker([0, 0], {renderer}).addTo(map);
			await new Promise((resolve) => { requestAnimationFrame(resolve); });

			map.removeLayer(renderer);
			path.setLatLng([1, 1]);
			map.setView([0, 0], 7, {animate: false});
			map.addLayer(renderer);

			expect(path._point).to.eql(map.latLngToLayerPoint([1, 1]).round());
			return path;
		}

		it('shows its paths again on SVG', async () => {
			const path = await toggle(new SVG());
			const {x, y} = map.latLngToContainerPoint([1, 1]);
			expect(document.elementFromPoint(x, y)).to.equal(path.getElement());
		});

		it('shows its paths again on Canvas', async () => {
			const renderer = new Canvas();
			const path = await toggle(renderer);
			const {x, y} = path._point.subtract(renderer._bounds.min).multiplyBy(window.devicePixelRatio);
			expect(renderer._ctx.getImageData(x, y, 1, 1).data[3]).to.be.greaterThan(0);
		});
	});

	describe('default renderer', () => {
		it('is SVG by default', () => {
			map = new LeafletMap(container);
			map.setView([55.8, 37.6], 6);

			const circle = new Circle([55.8, 37.6]).addTo(map);

			expect(map.getRenderer(circle)).to.be.instanceOf(SVG);
			expect(container.querySelector('.leaflet-pane svg path')).to.be.instanceOf(SVGPathElement);
			expect(container.querySelector('.leaflet-pane canvas')).to.be.null;
		});

		it('tolerates a non-Path layer, as markercluster passes', () => {
			map = new LeafletMap(container);
			map.setView([55.8, 37.6], 6);

			const group = new FeatureGroup().addTo(map);

			expect(map.getRenderer(group)).to.be.undefined;

			const circle = new Circle([55.8, 37.6]).addTo(map);
			expect(map.getRenderer(group)).to.equal(map.getRenderer(circle));
		});

		it('uses the map renderer option', () => {
			map = new LeafletMap(container, {renderer: new Canvas()});
			map.setView([55.8, 37.6], 6);

			new Circle([55.8, 37.6]).addTo(map);

			expect(container.querySelector('.leaflet-pane svg path')).to.be.null;
			expect(container.querySelector('.leaflet-pane canvas')).to.be.instanceOf(HTMLCanvasElement);
		});

		it('creates custom pane renderers of the same kind as the map renderer', () => {
			map = new LeafletMap(container, {renderer: new Canvas({tolerance: 5})});
			map.setView([55.8, 37.6], 6);
			map.createPane('custom');

			const circle = new Circle([55.8, 37.6], {pane: 'custom'}).addTo(map);
			const renderer = map.getRenderer(circle);

			expect(renderer).to.be.instanceOf(Canvas);
			expect(renderer).to.not.equal(map.options.renderer);
			expect(renderer.options.pane).to.equal('custom');
			expect(renderer.options.tolerance).to.equal(5);
			expect(map.getPane('custom').querySelector('canvas')).to.be.instanceOf(HTMLCanvasElement);
		});

		it('creates SVG custom pane renderers by default', () => {
			map = new LeafletMap(container);
			map.setView([55.8, 37.6], 6);
			map.createPane('custom');

			const circle = new Circle([55.8, 37.6], {pane: 'custom'}).addTo(map);

			expect(map.getRenderer(circle)).to.be.instanceOf(SVG);
			expect(map.getPane('custom').querySelector('svg')).to.be.instanceOf(SVGElement);
		});

		it('keeps a custom pane SVG renderer full size despite a max-width on svg in the page (#4600)', () => {
			const style = document.createElement('style');
			style.textContent = 'svg { max-width: 10px; max-height: 10px; }';
			document.head.append(style);
			map = new LeafletMap(container);
			map.setView([55.8, 37.6], 6);
			map.createPane('custom');

			new Circle([55.8, 37.6], {pane: 'custom'}).addTo(map);
			const {maxWidth, maxHeight} = getComputedStyle(map.getPane('custom').querySelector('svg'));
			style.remove();

			expect([maxWidth, maxHeight]).to.eql(['none', 'none']);
		});

		it('logs an error for the removed preferCanvas option', () => {
			const spy = sinon.stub(console, 'error');
			try {
				map = new LeafletMap(container, {preferCanvas: true});
			} finally {
				spy.restore();
			}
			expect(spy.calledOnce).to.be.true;
			expect(spy.firstCall.args[0]).to.contain('preferCanvas');
		});
	});
});
