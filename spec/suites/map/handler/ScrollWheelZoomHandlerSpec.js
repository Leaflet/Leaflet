import {LeafletMap} from 'leaflet';
import sinon from 'sinon';
import UIEventSimulator from 'ui-event-simulator';
import {createContainer, removeMapContainer} from '../../SpecHelper.js';

describe('ScrollWheelZoomHandler', () => {
	let container, map, clock;
	const scrollIn = {
		deltaY: -120,
		deltaMode: 0
	};
	const scrollOut = {
		deltaY: 120,
		deltaMode: 0
	};

	beforeEach(() => {
		container = createContainer();
		map = new LeafletMap(container, {
			center: [0, 0],
			zoom: 3,
			zoomAnimation: false
		});
	});

	afterEach(() => {
		sinon.restore();
		removeMapContainer(map, container);
	});

	it('zooms out while firing \'wheel\' event', (done) => {
		const zoom = map.getZoom();

		UIEventSimulator.fire('wheel', container, scrollOut);

		map.on('zoomend', () => {
			expect(map.getZoom()).to.be.lessThan(zoom);
			done();
		});
	});

	it('zooms in while firing \'wheel\' event', (done) => {
		const zoom = map.getZoom();
		UIEventSimulator.fire('wheel', container, scrollIn);

		map.on('zoomend', () => {
			expect(map.getZoom()).to.be.greaterThan(zoom);
			done();
		});
	});

	it('scrollWheelZoom: \'center\'', (done) => {
		map.options.scrollWheelZoom = 'center';
		const zoom = map.getZoom();
		UIEventSimulator.fire('wheel', container, scrollIn);

		map.on('zoomend', () => {
			expect(map.getCenter()).to.be.nearLatLng([0, 0]);
			expect(map.getZoom()).to.be.greaterThan(zoom);
			done();
		});
	});

	it('lets the wheel scroll before the map has a view', () => {
		map.remove();
		map = new LeafletMap(container, {zoom: 3, zoomAnimation: false});
		clock = sinon.useFakeTimers({toFake: ['setTimeout', 'clearTimeout', 'Date']});
		const beforeLoad = new WheelEvent('wheel', {...scrollIn, cancelable: true});

		container.dispatchEvent(beforeLoad);
		clock.tick(100);
		expect(beforeLoad.defaultPrevented).to.be.false;

		map.setView([0, 0]);
		expect(map.getZoom()).to.equal(3);
		const afterLoad = new WheelEvent('wheel', {...scrollIn, cancelable: true});
		container.dispatchEvent(afterLoad);
		clock.tick(100);
		expect(afterLoad.defaultPrevented).to.be.true;
		expect(map.getZoom()).to.be.greaterThan(3);
	});

	it('changes the option \'wheelDebounceTime\'', (done) => {
		map.options.wheelDebounceTime = 100;
		const zoom = map.getZoom();

		const spy = sinon.spy();
		map.on('zoomend', spy);

		UIEventSimulator.fire('wheel', container, scrollIn);
		setTimeout(() => {
			UIEventSimulator.fire('wheel', container, scrollIn);

			expect(spy.notCalled).to.be.true;
		}, 50);

		map.on('zoomend', () => {
			expect(map.getZoom()).to.be.greaterThan(zoom);
			done();
		});
	});

	it('changes the option \'wheelPxPerZoomLevel\'', () => {
		clock = sinon.useFakeTimers({toFake: ['setTimeout', 'clearTimeout', 'Date']});
		map.setZoom(15, {animate: false});
		clock.tick(300);

		const zoom = map.getZoom();
		UIEventSimulator.fire('wheel', container, scrollIn);
		clock.tick(100);

		expect(map.getZoom()).to.be.greaterThan(zoom);
		const zoomDiff = map.getZoom() - zoom;

		map.setZoom(zoom, {animate: false});
		expect(map.getZoom()).to.equal(zoom);

		map.options.wheelPxPerZoomLevel = 15 / window.devicePixelRatio;
		clock.tick(300);
		UIEventSimulator.fire('wheel', container, scrollIn);
		clock.tick(100);

		expect(map.getZoom() - zoom).to.be.greaterThan(zoomDiff);
	});

	it('zooms by at most one level per hard scroll with reduced motion', () => {
		clock = sinon.useFakeTimers({toFake: ['setTimeout', 'clearTimeout', 'Date']});
		const zoom = map.getZoom();
		const hardScrollIn = {deltaY: -3000, deltaMode: 0};

		UIEventSimulator.fire('wheel', container, hardScrollIn);
		clock.tick(100);
		expect(map.getZoom() - zoom).to.be.greaterThan(1);

		map.setZoom(zoom, {animate: false});
		clock.tick(300);

		const matchMedia = window.matchMedia.bind(window);
		const reduced = query => (query === '(prefers-reduced-motion: reduce)' ? {matches: true} : matchMedia(query));
		sinon.stub(window, 'matchMedia').callsFake(reduced);

		UIEventSimulator.fire('wheel', container, hardScrollIn);
		clock.tick(100);
		expect(map.getZoom() - zoom).to.equal(1);
	});

	it('zooms three times as far with Shift held', () => {
		clock = sinon.useFakeTimers({toFake: ['setTimeout', 'clearTimeout', 'Date']});
		map.setZoom(10, {animate: false});
		clock.tick(300);

		UIEventSimulator.fire('wheel', container, scrollIn);
		clock.tick(100);
		expect(map.getZoom()).to.equal(11);

		clock.tick(300);
		UIEventSimulator.fire('wheel', container, {...scrollIn, shiftKey: true});
		clock.tick(100);
		expect(map.getZoom()).to.equal(14);

		clock.tick(300);
		UIEventSimulator.fire('wheel', container, {...scrollOut, shiftKey: true});
		clock.tick(100);
		expect(map.getZoom()).to.equal(11);
	});

	it('zooms with Shift held when the browser turns the wheel into a horizontal scroll', () => {
		clock = sinon.useFakeTimers({toFake: ['setTimeout', 'clearTimeout', 'Date']});
		map.setZoom(10, {animate: false});
		clock.tick(300);

		UIEventSimulator.fire('wheel', container, {deltaX: -120, deltaMode: 0});
		clock.tick(100);
		expect(map.getZoom()).to.equal(10);

		UIEventSimulator.fire('wheel', container, {deltaX: -120, deltaMode: 0, shiftKey: true});
		clock.tick(100);
		expect(map.getZoom()).to.equal(13);
	});

	it('zooms the same with and without Shift with shiftWheelZoom: false', () => {
		clock = sinon.useFakeTimers({toFake: ['setTimeout', 'clearTimeout', 'Date']});
		map.options.shiftWheelZoom = false;
		map.setZoom(10, {animate: false});
		clock.tick(300);

		UIEventSimulator.fire('wheel', container, {...scrollIn, shiftKey: true});
		clock.tick(100);
		expect(map.getZoom()).to.equal(11);

		clock.tick(300);
		UIEventSimulator.fire('wheel', container, {deltaX: -120, deltaMode: 0, shiftKey: true});
		clock.tick(100);
		expect(map.getZoom()).to.equal(12);
	});

	it('follows the larger axis with Shift held, so a little vertical jitter doesn\'t flip the zoom', () => {
		clock = sinon.useFakeTimers({toFake: ['setTimeout', 'clearTimeout', 'Date']});
		map.setZoom(10, {animate: false});
		clock.tick(300);

		UIEventSimulator.fire('wheel', container, {deltaX: -120, deltaY: 1, deltaMode: 0, shiftKey: true});
		clock.tick(100);
		expect(map.getZoom()).to.equal(13);

		clock.tick(300);
		UIEventSimulator.fire('wheel', container, {deltaX: 120, deltaY: -1, deltaMode: 0, shiftKey: true});
		clock.tick(100);
		expect(map.getZoom()).to.equal(10);
	});

	it('takes Shift from the wheel events that scroll, not from ones that add nothing', () => {
		clock = sinon.useFakeTimers({toFake: ['setTimeout', 'clearTimeout', 'Date']});
		map.setZoom(10, {animate: false});
		clock.tick(300);

		UIEventSimulator.fire('wheel', container, {deltaX: -120, deltaMode: 0, shiftKey: true});
		UIEventSimulator.fire('wheel', container, {deltaX: -10, deltaMode: 0});
		clock.tick(100);
		expect(map.getZoom()).to.equal(13);

		clock.tick(300);
		UIEventSimulator.fire('wheel', container, scrollIn);
		UIEventSimulator.fire('wheel', container, {deltaY: 0, deltaMode: 0, shiftKey: true});
		clock.tick(100);
		expect(map.getZoom()).to.equal(14);
	});

	it('ignores wheel zooms right after a zoom without animation, like an animated zoom does', () => {
		clock = sinon.useFakeTimers({toFake: ['setTimeout', 'clearTimeout', 'Date']});
		const zoom = map.getZoom();
		const zoomend = sinon.spy();
		map.on('zoomend', zoomend);

		UIEventSimulator.fire('wheel', container, scrollIn);
		clock.tick(100);
		UIEventSimulator.fire('wheel', container, scrollIn);
		clock.tick(100);

		expect(zoomend.calledOnce).to.be.true;
		const zoom2 = map.getZoom();
		expect(zoom2).to.be.greaterThan(zoom);

		clock.tick(200);
		UIEventSimulator.fire('wheel', container, scrollIn);
		clock.tick(100);
		expect(map.getZoom()).to.be.greaterThan(zoom2);
	});

	it('waits wheelDebounceTime after being disabled and enabled during a wheel gesture', () => {
		clock = sinon.useFakeTimers({toFake: ['setTimeout', 'clearTimeout', 'Date'], now: 1e6});
		const zoom = map.getZoom();
		const zoomend = sinon.spy();
		map.on('zoomend', zoomend);

		UIEventSimulator.fire('wheel', container, scrollIn);
		map.scrollWheelZoom.disable();
		clock.tick(1000);
		map.scrollWheelZoom.enable();
		expect(map.getZoom()).to.equal(zoom);

		UIEventSimulator.fire('wheel', container, scrollIn);
		clock.tick(0);
		expect(zoomend.called).to.be.false;

		clock.tick(map.options.wheelDebounceTime);
		expect(zoomend.calledOnce).to.be.true;
		expect(map.getZoom()).to.be.greaterThan(zoom);
	});

	it('sets originalEvent to the wheel event in move and zoom events', (done) => {
		const log = [];
		map.on('movestart move moveend zoomstart zoom zoomend', e => log.push(e.originalEvent));
		map.on('moveend', () => {
			expect(log.length).to.be.greaterThan(2);
			expect(log.every(ev => ev?.type === 'wheel')).to.be.true;
			done();
		});
		UIEventSimulator.fire('wheel', container, scrollIn);
	});
});
