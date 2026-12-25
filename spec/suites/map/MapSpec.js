import {Bounds, Canvas, CircleMarker, DivIcon, DomEvent, DomUtil, GridLayer, Handler, LatLngBounds, Layer, LayerGroup, LeafletMap, Marker, Point, Polygon, Popup, SimpleCRS, TileLayer, Util, LayersControl, LatLng, FullscreenControl} from 'leaflet';
import sinon from 'sinon';
import UIEventSimulator from 'ui-event-simulator';
import {createContainer, removeMapContainer} from '../SpecHelper.js';

const translateRe = /translate3d\(([-\d.e]+)px, *([-\d.e]+)px/;

// SimpleCRS with the axes rotated by 30°
const cos = Math.cos(Math.PI / 6), sin = Math.sin(Math.PI / 6);
class RotatedCRS extends SimpleCRS {
	static projection = {
		project: ll => new Point(cos * ll.lng - sin * ll.lat, sin * ll.lng + cos * ll.lat),
		unproject: p => new LatLng(cos * p.y - sin * p.x, cos * p.x + sin * p.y)
	};
}

describe('Map', () => {
	let container,
	map;

	beforeEach(() => {
		container = createContainer();
		map = new LeafletMap(container);
	});

	afterEach(() => {
		sinon.restore();
		removeMapContainer(map, container);
	});

	describe('container classes', () => {
		it('adds leaflet-retina only on high-DPI screens', () => {
			const dpr = sinon.stub(window, 'devicePixelRatio').value(1);
			const container1 = createContainer();
			const map1 = new LeafletMap(container1);
			dpr.value(2);
			const container2 = createContainer();
			const map2 = new LeafletMap(container2);
			dpr.restore();

			expect(container1.classList.contains('leaflet-retina')).to.be.false;
			expect(container2.classList.contains('leaflet-retina')).to.be.true;
			removeMapContainer(map1, container1);
			removeMapContainer(map2, container2);
		});
	});

	// For #7193 and #9119.
	describe('ARIA attributes on the container', () => {
		it('sets aria-label and role if not set', () => {
			expect(container.getAttribute('role')).to.equal('region');
			expect(container.getAttribute('aria-label')).to.equal('Map');
		});

		it('does not override aria-label and role if already set', () => {
			const container1 = createContainer();
			container1.setAttribute('role', 'group');
			container1.setAttribute('aria-label', 'My custom map name');

			const map1 = new LeafletMap(container1);
			expect(container1.getAttribute('role')).to.equal('group');
			expect(container1.getAttribute('aria-label')).to.equal('My custom map name');
			removeMapContainer(map1, container1);
		});
	});

	describe('translate', () => {
		const fr = {'Map': 'Carte', 'Marker': 'Marqueur', 'Zoom in': 'Zoom avant', 'Layers': 'Couches', 'Enter fullscreen': 'Plein écran', 'Close popup': 'Fermer'};

		it('returns the text unchanged by default or when the option is unset', () => {
			expect(map.translate('Zoom in')).to.equal('Zoom in');
			map.options.translate = undefined;
			expect(map.translate('Zoom in')).to.equal('Zoom in');
		});

		it('translates built-in labels', () => {
			const container1 = createContainer();
			const map1 = new LeafletMap(container1, {translate: text => fr[text]}).setView([0, 0], 1);
			new LayersControl().addTo(map1);
			new FullscreenControl().addTo(map1);
			new Popup().setLatLng([0, 0]).setContent('x').openOn(map1);
			new Marker([0, 0]).addTo(map1);
			const q = selector => container1.querySelector(selector);

			expect(container1.getAttribute('aria-label')).to.equal('Carte');
			expect(q('.leaflet-control-zoom-in').title).to.equal('Zoom avant');
			expect(q('.leaflet-control-zoom-out').title).to.equal('Zoom out');
			expect(q('.leaflet-control-layers-toggle').title).to.equal('Couches');
			expect(q('.leaflet-control-fullscreen a').title).to.equal('Plein écran');
			expect(q('.leaflet-popup-close-button').getAttribute('aria-label')).to.equal('Fermer');
			expect(q('.leaflet-marker-icon').alt).to.equal('Marqueur');
			removeMapContainer(map1, container1);
		});

		it('Attributions with English-sounding names have lang=en attribute', () => {
			const container1 = createContainer();
			const map1 = new LeafletMap(container1, {translate: text => fr[text]}).setView([0, 0], 1);
			new TileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {maxZoom: 19}).addTo(map1);
			const q = selector => container1.querySelector(selector);

			expect(q('.leaflet-control-attribution a[href *= leafletjs]').lang).to.equal('en');
			expect(q('.leaflet-control-attribution a[href *= openstreetmap]').lang).to.equal('en');

			removeMapContainer(map1, container1);
		});
	});

	describe('#remove', () => {
		let spy;

		beforeEach(() => {
			spy = sinon.spy();
		});

		it('fires an unload event if loaded', () => {
			map.setView([0, 0], 0);
			map.on('unload', spy);
			map.remove();
			map = null;
			expect(spy.called).to.be.true;
		});

		it('fires no unload event if not loaded', () => {
			map.on('unload', spy);
			map.remove();
			map = null;
			expect(spy.called).not.to.be.true;
		});

		describe('corner case checking', () => {
			it('throws an exception upon reinitialization', () => {
				expect(() => new LeafletMap(container))
					.to.throw('Map container is already initialized.');
			});

			it('throws an exception if a container is not found', () => {
				expect(() => new LeafletMap('nonexistentdivelement'))
					.to.throw('Map container not found.');
			});
		});

		it('undefines container._leaflet_id', () => {
			expect(container._leaflet_id).to.be.ok;
			map.remove();
			map = null;
			expect(container._leaflet_id).to.equal(undefined);
		});

		it('unbinds events', () => {
			// before actual test: make sure that events are ok
			map.setView([0, 0], 0);
			map.on('click', spy);
			UIEventSimulator.fire('click', container);
			expect(spy.called).to.be.true;

			// actual test
			spy = sinon.spy();
			map.on('click dblclick pointerdown pointerup pointermove', spy);
			map.remove();
			map = null;

			UIEventSimulator.fire('click', container);
			UIEventSimulator.fire('dblclick', container);
			UIEventSimulator.fire('pointerdown', container);
			UIEventSimulator.fire('pointerup', container);
			UIEventSimulator.fire('pointermove', container);

			expect(spy.called).to.be.false;
		});

		it('stops resetting the container scroll', () => {
			const setScroll = (y) => {
				container.scrollTop = y;
				container.dispatchEvent(new Event('scroll'));
			};
			const content = document.createElement('div');
			content.style.height = '2000px';
			container.append(content);

			setScroll(100);
			expect(container.scrollTop).to.equal(0);

			map.remove();
			map = null;

			setScroll(100);
			expect(container.scrollTop).to.equal(100);
		});

		it('leaves handlers disabled when a handler re-enables another on disable', () => {
			class GestureHandler extends Handler {
				addHooks() { this._map.scrollWheelZoom.disable(); }
				removeHooks() { this._map.scrollWheelZoom.enable(); }
			}
			map.addHandler('gestureHandler', GestureHandler);
			map.gestureHandler.enable();
			const {scrollWheelZoom} = map;

			map.remove();
			map = null;

			expect(scrollWheelZoom.enabled()).to.be.false;
		});

		it('does not throw if removed during animation', async () => {
			map.setView([0, 0], 1).setMaxBounds([[0, 1], [2, 3]]);

			// Force creation of animation proxy,
			// otherwise browser checks disable it
			map._createAnimProxy();

			// #6775 Remove the map in the middle of the animation, from the zoom event fired on transition end
			const removed = new Promise((resolve) => {
				map.once('zoom', () => {
					map.remove();
					map = null;
					resolve();
				});
			});
			map.setZoom(2);
			await removed;
		});

		// For #9575
		it('does not throw if removed before transition end complete', async () => {
			const clock = sinon.useFakeTimers({toFake: ['setTimeout', 'clearTimeout']});

			map.setView([0, 0], 1).setMaxBounds([[0, 1], [2, 3]]);
			map._createAnimProxy();
			map.setZoom(2);

			// let the zoom animation start, then remove the map before its transition end timer fires
			await new Promise((resolve) => { requestAnimationFrame(resolve); });
			map.remove();
			map = null;

			try {
				clock.tick(300);
			} finally {
				clock.restore();
			}
		});

		it('throws error if container is reused by other instance', () => {
			map.remove();
			const map2 = new LeafletMap(container);

			expect(() => {
				map.remove();
			}).to.throw();

			map2.remove(); // clean up
			map = null;
		});
	});

	describe('#getCenter', () => {
		it('throws if not set before', () => {
			expect(() => {
				map.getCenter();
			}).to.throw();
		});

		it('returns a precise center when zoomed in after being set (#426)', () => {
			const center = new LatLng(10, 10);
			map.setView(center, 1);
			map.setZoom(19);
			expect(map.getCenter()).to.eqlLatLng(center);
		});

		it('returns correct center after invalidateSize (#1919)', () => {
			const center = new LatLng(10, 10);
			map.setView(center, 1);
			container.style.width = '300px';
			map.invalidateSize({pan: false});
			expect(map.getCenter().equals(center)).to.be.false;
		});

		it('keeps a precise center after invalidateSize without a size change', () => {
			const center = new LatLng(10.0001, 10.0001);
			map.setView(center, 1);
			map.invalidateSize();
			expect(map.getCenter()).to.eql(center);
		});

		it('returns a new object that can be mutated without affecting the map', () => {
			map.setView([10, 10], 1);
			const center = map.getCenter();
			center.lat += 10;
			expect(map.getCenter()).to.eqlLatLng(new LatLng(10, 10));
		});

		it('keeps a precise center through animated zooms after a pan', () => {
			container.style.width = '801px';
			container.style.height = '601px';
			map.setView([51.18, -1.83], 14);
			map.panBy([37, 23], {animate: false});
			const center = map.getCenter();

			const clock = sinon.useFakeTimers({toFake: ['setTimeout', 'clearTimeout', 'requestAnimationFrame']});
			const zoomend = sinon.spy();
			map.on('zoomend', zoomend);
			for (const zoom of [13, 12, 11, 10, 9, 8, 7, 6, 7, 8, 9, 10, 11, 12, 13, 14]) {
				map.setZoom(zoom, {animate: true});
				clock.tick(1100);
			}
			clock.restore();

			expect(zoomend.callCount).to.equal(16);
			expect(map.getCenter()).to.eqlLatLng(center);
		});
	});

	describe('#whenReady', () => {
		describe('when the map has not yet been loaded', () => {
			it('calls the callback when the map is loaded', () => {
				const spy = sinon.spy();
				map.whenReady(spy);
				expect(spy.called).to.be.false;

				map.setView([0, 0], 1);
				expect(spy.called).to.be.true;
			});
		});

		describe('when the map has already been loaded', () => {
			it('calls the callback immediately', () => {
				const spy = sinon.spy();
				map.setView([0, 0], 1);
				map.whenReady(spy);

				expect(spy.called).to.be.true;
			});
		});
	});

	describe('#setView', () => {
		it('sets the view of the map', () => {
			expect(map.setView([51.505, -0.09], 13)).to.equal(map);
			expect(map.getZoom()).to.equal(13);
			expect(map.getCenter().distanceTo([51.505, -0.09])).to.be.lessThan(5);
		});

		it('can be passed without a zoom specified', () => {
			map.setZoom(13);
			expect(map.setView([51.605, -0.11])).to.equal(map);
			expect(map.getZoom()).to.equal(13);
			expect(map.getCenter().distanceTo([51.605, -0.11])).to.be.lessThan(5);
		});

		it('limits initial zoom when no zoom specified', () => {
			map.options.maxZoom = 20;
			map.setZoom(100);
			expect(map.setView([51.605, -0.11])).to.equal(map);
			expect(map.getZoom()).to.equal(20);
			expect(map.getCenter().distanceTo([51.605, -0.11])).to.be.lessThan(5);
		});

		it('defaults to zoom passed as map option', () => {
			const map = new LeafletMap(document.createElement('div'), {zoom: 13});
			const zoom = map.setView([51.605, -0.11]).getZoom();
			map.remove(); // clean up
			expect(zoom).to.equal(13);
		});

		it('passes duration option to the pan animation', () => {
			const map = new LeafletMap(document.createElement('div'), {zoom: 13, center: [0, 0]});
			map._panBy = sinon.spy();
			map.setView([51.605, -0.11], 13, {animate: true, duration: 13});
			map.remove(); // clean up
			expect(map._panBy.callCount).to.eql(1);
			expect(map._panBy.args[0][1].duration).to.eql(13);
		});

		it('accepts frozen animation options when changing the view', () => {
			map.setView([0, 0], 13);
			const center = new LatLng(51.505, -0.09);
			const options = Object.freeze({animate: false});

			expect(map.setView(center, 13, options)).to.equal(map);
			expect(map.getCenter()).to.be.nearLatLng(center);
			expect(map.setView(center, 14, options)).to.equal(map);
			expect(map.getZoom()).to.equal(14);
		});

		it('prevents firing movestart noMoveStart', (done) => {
			const movestartSpy = sinon.spy();
			map.on('movestart', movestartSpy);
			map.on('moveend', () => {
				expect(movestartSpy.notCalled).to.eql(true);
				done();
			});

			map.setView([51.505, -0.09], 13, {pan: {noMoveStart: true}});
		});

		describe('during a zoom animation', () => {
			let clock;

			beforeEach(() => {
				map.setView([0, 0], 13);
				clock = sinon.useFakeTimers({toFake: ['setTimeout', 'clearTimeout', 'requestAnimationFrame', 'cancelAnimationFrame']});
				map._animateZoom(new LatLng(0.0005, 0.0005), 14);
			});

			afterEach(() => {
				clock.restore();
			});

			it('applies the latest view after the animation', () => {
				map.setView([0.001, 0.001], 15, {animate: false});
				map.setView([0.002, 0.002], 16, {animate: false});
				clock.tick(1100);
				expect(map.getZoom()).to.equal(16);
				expect(map.getCenter()).to.be.nearLatLng([0.002, 0.002]);
			});

			it('applies a new center after the animation', () => {
				map.setView([0.001, 0.001], undefined, {animate: false});
				clock.tick(1100);
				expect(map.getZoom()).to.equal(14);
				expect(map.getCenter()).to.be.nearLatLng([0.001, 0.001]);
			});

			it('drops the waiting view when stopped', () => {
				map.setView([0.001, 0.001], 15, {animate: false});
				map.stop();
				clock.tick(250);
				expect(map.getZoom()).to.equal(14);
				expect(map.getCenter()).to.be.nearLatLng([0.0005, 0.0005]);
			});

			it('applies the waiting view a frame after the animation ends', () => {
				map.setView([0.001, 0.001], 15, {animate: false});
				map._onZoomTransitionEnd();
				expect(map.getZoom()).to.equal(14);
				clock.tick(20);
				expect(map.getZoom()).to.equal(15);
			});

			it('drops the waiting view when stopped after the animation ends', () => {
				map.setView([0.001, 0.001], 15, {animate: false});
				map._onZoomTransitionEnd();
				map.stop();
				clock.tick(20);
				expect(map.getZoom()).to.equal(14);
			});
		});
	});

	describe('#setZoom', () => {
		describe('when the map has not yet been loaded', () => {
			it('set zoom level is not limited by max zoom', () => {
				map.options.maxZoom = 10;
				map.setZoom(15);

				expect(map.getZoom()).to.equal(15);
			});

			it('overwrites zoom passed as map option', () => {
				const map2 = new LeafletMap(document.createElement('div'), {zoom: 13});
				map2.setZoom(15);
				const zoom = map2.getZoom();

				map2.remove(); // clean up
				expect(zoom).to.equal(15);
			});
		});

		describe('when the map has been loaded', () => {
			beforeEach(() => {
				map.setView([0, 0], 0); // loads map
			});

			it('set zoom level is limited by max zoom', () => {
				map.options.maxZoom = 10;
				map.setZoom(15);

				expect(map.getZoom()).to.equal(10);
			});

			it('does not overwrite zoom passed as map option', () => {
				const map2 = new LeafletMap(document.createElement('div'), {zoom: 13});
				map2.setView([0, 0]);
				map2.setZoom(15);
				const zoom = map2.getZoom();

				map2.remove(); // clean up
				expect(zoom).to.equal(13);
			});

			describe('combined with setView', () => {
				const settle = () => new Promise((resolve) => {
					const check = () => (map._animatingZoom || map._zoomAnimFrame || map._panAnim?._inProgress ?
						setTimeout(check, 20) : resolve());
					setTimeout(check, 20);
				});

				beforeEach(() => {
					map.setView([0, 0], 10, {animate: false});
				});

				it('ends at the same view after setView then setZoom', async () => {
					map.setView([0.1, 0.1]);
					map.setZoom(11);
					await settle();
					expect(map.getZoom()).to.equal(11);
					expect(map.getCenter()).to.be.nearLatLng([0.1, 0.1]);
				});

				it('ends at the same view after setZoom then setView', async () => {
					map.setZoom(11);
					map.setView([0.1, 0.1]);
					await settle();
					expect(map.getZoom()).to.equal(11);
					expect(map.getCenter()).to.be.nearLatLng([0.1, 0.1]);
				});

				it('keeps the zoom within a minZoom set after setZoom', async () => {
					map.setZoom(8);
					map.setMinZoom(9);
					await settle();
					expect(map.getZoom()).to.equal(9);
				});

				it('keeps the zoom within a maxZoom set after setZoom', async () => {
					map.setZoom(12);
					map.setMaxZoom(11);
					await settle();
					expect(map.getZoom()).to.equal(11);
				});

				it('keeps a zoom that is within a minZoom set after setZoom', async () => {
					map.setView([0, 0], 8, {animate: false});
					map.setZoom(12);
					map.setMinZoom(10);
					await settle();
					expect(map.getZoom()).to.equal(12);
				});

				it('adds up zoomIn calls made before the animation starts', async () => {
					map.zoomIn();
					map.zoomIn();
					await settle();
					expect(map.getZoom()).to.equal(12);
				});

				it('keeps the zoom after setZoom then panTo', async () => {
					map.setZoom(11);
					map.panTo([0.1, 0.1]);
					await settle();
					expect(map.getZoom()).to.equal(11);
					expect(map.getCenter()).to.be.nearLatLng([0.1, 0.1]);
				});

				it('pans from the target after panTo then panBy', async () => {
					const expected = map.unproject(map.project([0.1, 0.1]).add([100, 0]));
					map.panTo([0.1, 0.1]);
					map.panBy([100, 0]);
					await settle();
					expect(map.getCenter()).to.be.nearLatLng(expected, 2e-3); // pans snap to whole pixels
				});

				it('adds up chained panBy calls', async () => {
					const expected = map.unproject(map.project(map.getCenter()).add([200, 0]));
					map.panBy([100, 0]);
					map.panBy([100, 0]);
					await settle();
					expect(map.getCenter()).to.be.nearLatLng(expected, 2e-3); // pans snap to whole pixels
				});

				it('keeps a panBy made between setView and setZoom', async () => {
					const expected = map.unproject(map.project([0.1, 0.1]).add([100, 0]));
					map.setView([0.1, 0.1]);
					map.panBy([100, 0]);
					map.setZoom(11);
					await settle();
					expect(map.getZoom()).to.equal(11);
					expect(map.getCenter()).to.be.nearLatLng(expected, 2e-3); // pans snap to whole pixels
				});
			});
		});

		describe('immediately after a pan (#7158)', () => {
			let clock;

			beforeEach(() => {
				map.setView([0, 0], 10);
				clock = sinon.useFakeTimers({
					toFake: ['Date', 'requestAnimationFrame', 'cancelAnimationFrame', 'setTimeout', 'clearTimeout']
				});
			});

			afterEach(() => {
				clock.restore();
			});

			function checkPanTo(zoom, {animatePan, animateZoom}) {
				const center = [0.1, 0.1], events = [];
				map.on('movestart moveend zoomstart zoomend', e => events.push(e.type));

				map.panTo(center, {animate: animatePan});
				expect(events).to.eql(animatePan ? ['movestart'] : ['movestart', 'moveend']);
				map.setZoom(zoom, {animate: animateZoom});
				expect(map.getZoom()).to.equal(animateZoom ? 10 : zoom);
				clock.tick(1100);

				expect(map.getCenter()).to.eqlLatLng(center);
				expect(map.getZoom()).to.equal(zoom);
				expect(events).to.eql(['movestart', 'moveend', 'zoomstart', 'movestart', 'zoomend', 'moveend']);
			}

			it('zooms in towards an animated panTo target', () => {
				checkPanTo(11, {animatePan: true, animateZoom: true});
			});

			it('zooms out instantly during an animated panTo', () => {
				checkPanTo(9, {animatePan: true, animateZoom: false});
			});

			it('animates a zoom out from the exact target of an instant panTo', () => {
				checkPanTo(9, {animatePan: false, animateZoom: true});
			});

			it('keeps the exact panTo target with both animations disabled', () => {
				checkPanTo(16, {animatePan: false, animateZoom: false});
			});

			it('uses the panTo target even after the pane has started moving', () => {
				const center = [0.1, 0.1];
				map.panTo(center);
				clock.tick(100);
				expect(map.getCenter().lat).to.be.above(0).and.below(center[0]);
				map.setZoom(16);
				clock.tick(300);
				expect(map.getZoom()).to.equal(16);
				expect(map.getCenter()).to.eqlLatLng(center);
			});

			it('keeps a panTo target less than half a pixel away when zooming in', () => {
				const center = [0.0005, 0.0005];
				map.panTo(center).setZoom(16);
				expect(map.getZoom()).to.equal(16);
				expect(map.getCenter()).to.eqlLatLng(center);
			});

			it('keeps a distant panTo target when both changes reset the view', () => {
				const center = [51.505, -0.09];
				map.panTo(center).setZoom(16);
				expect(map.getZoom()).to.equal(16);
				expect(map.getCenter()).to.eqlLatLng(center);
			});

			it('limits an animated panTo target to maxBounds at the new zoom', () => {
				const center = [0, 1];
				map.setMaxBounds([[-1, -1], [1, 1]]);
				map.panTo(center, {animate: true}).setZoom(9, {animate: false});
				const actual = map.getCenter();
				map.setView(center, 9, {reset: true});
				expect(actual).to.eqlLatLng(map.getCenter());
			});

			['setZoom', 'zoomIn', 'zoomOut'].forEach((method) => {
				it(`keeps the panBy target when calling ${method}`, () => {
					const offset = [50, 25];
					const expected = map.unproject(map.project(map.getCenter()).add(offset));
					map.panBy(offset);
					map[method](method === 'setZoom' ? 11 : 1);
					clock.tick(1100);
					expect(map.getZoom()).to.equal(method === 'zoomOut' ? 9 : 11);
					expect(map.getCenter()).to.eqlLatLng(expected);
				});
			});
		});

		it('can be passed without a zoom specified and keep previous zoom', () => {
			map.setView([0, 0], 5);
			map.setZoom();

			expect(map.getZoom()).to.equal(5);
		});

		it('can be passed with a zoom level of infinity', () => {
			map.setZoom(Infinity);

			expect(map.getZoom()).to.equal(Infinity);
		});
	});

	describe('#stop', () => {
		const nextFrame = () => new Promise((resolve) => { requestAnimationFrame(resolve); });
		let clock;

		// animations measure progress with Date.now, so a slow first frame could otherwise finish them before stop
		beforeEach(() => {
			clock = sinon.useFakeTimers({toFake: ['Date']});
		});

		afterEach(() => {
			clock.restore();
		});

		it('stops the execution of the flyTo animation', async () => {
			map.setView([0, 0], 2);
			map.flyTo([51.505, -0.09], 5);
			clock.tick(100);
			await nextFrame();
			map.stop();

			const center = map.getCenter(), zoom = map.getZoom();
			clock.tick(1000);
			await nextFrame();
			await nextFrame();

			expect(map.getCenter()).to.eqlLatLng(center);
			expect(map.getZoom()).to.equal(zoom);
			expect(zoom).to.be.below(5);
		});

		it('keeps the map where the flyTo animation was stopped', async () => {
			map.setView([0, 0], 2);
			map.flyTo([51.505, -0.09], 5);
			clock.tick(100);
			await nextFrame();

			const center = map.getCenter();
			map.stop();

			expect(map.getCenter()).to.be.nearLatLng(center);
		});

		it('stops the execution of the panTo animation', async () => {
			map.setView([0, 0], 2);
			map.panTo([51.505, -0.09]);
			clock.tick(100);
			await nextFrame();
			map.stop();

			const center = map.getCenter();
			clock.tick(1000);
			await nextFrame();
			await nextFrame();

			expect(map.getCenter()).to.eqlLatLng(center);
			expect(center.lat).to.be.within(1, 51);
		});
	});

	describe('#setZoomAround', () => {
		beforeEach(() => {
			map.setView([0, 0], 0); // loads map
		});

		it('pass Point and change pixel in view', () => {
			const point = new Point(5, 5);
			map.setZoomAround(point, 5);

			expect(map.getBounds().contains(map.options.crs.pointToLatLng(point, 5))).to.be.false;
		});

		it('pass Point and change pixel in view at high zoom', () => {
			const point = new Point(5, 5);
			map.setZoomAround(point, 18);

			expect(map.getBounds().contains(map.options.crs.pointToLatLng(point, 18))).to.be.false;
		});

		it('pass latLng and keep specified latLng in view', () => {
			map.setZoomAround([5, 5], 5);

			expect(map.getBounds().contains([5, 5])).to.be.true;
		});

		it('pass latLng and keep specified latLng stationary at high zoom', () => {
			const point = map.latLngToContainerPoint([5, 5]);
			map.setZoomAround([5, 5], 12);

			expect(map.latLngToContainerPoint([5, 5])).to.be.near(point);
		});

		it('returns to the same view when zooming out and back in around a point (#3737)', () => {
			container.style.width = '801px';
			container.style.height = '601px';
			map.setView([51.18, -1.83], 14);
			const point = new Point(612, 143);
			const latlng = map.containerPointToLatLng(point);

			for (const zoom of [13, 12, 11, 10, 9, 8, 7, 6, 7, 8, 9, 10, 11, 12, 13, 14]) {
				map.setZoomAround(point, zoom, {animate: false});
			}

			expect(map.containerPointToLatLng(point)).to.eqlLatLng(latlng);
		});

		it('keeps the point stationary when the zoom is limited or snapped', () => {
			map.options.maxZoom = 5;
			const point = new Point(40, 60);

			for (const zoom of [7, 4.6]) {
				map.setView([20, 30], 4, {animate: false});
				const latlng = map.containerPointToLatLng(point);
				map.setZoomAround(point, zoom, {animate: false});

				expect(map.getZoom()).to.equal(5);
				expect(map.latLngToContainerPoint(latlng)).to.be.near(point);
			}
		});

		it('throws if map is not loaded', () => {
			const unloadedMap = new LeafletMap(document.createElement('div'));

			expect(() => unloadedMap.setZoomAround([5, 5], 4)).to.throw();
		});

		it('throws if zoom is undefined', () => {
			expect(() => map.setZoomAround([5, 5])).to.throw();
		});

		it('throws if latLng is undefined', () => {
			expect(() => map.setZoomAround([undefined, undefined], 4)).to.throw();
		});

		it('does not throw if latLng is infinity', () => {
			map.setView([5, 5]);
			map.setZoomAround([Infinity, Infinity], 4);

			expect(map.getCenter()).to.be.ok;
		});
	});

	describe('#getBounds', () => {
		it('is safe to call from within a moveend callback during initial load (#1027)', () => {
			const map = new LeafletMap(document.createElement('div'));
			map.on('moveend', () => {
				map.getBounds();
			});
			map.setView([51.505, -0.09], 13);
			map.remove(); // clean up
		});
	});

	describe('#getBoundsZoom', () => {
		const halfLength = 0.00025;
		const bounds = [[-halfLength, -halfLength], [halfLength, halfLength]];
		const wideBounds = [[-halfLength, -halfLength * 10], [halfLength, halfLength * 10]];
		const padding = [100, 100];
		const height = '400px';

		it('returns high levels of zoom with small areas and big padding', () => {
			container.style.height = height;
			expect(map.getBoundsZoom(bounds, false, padding)).to.be.equal(19);
		});

		it('returns multiples of zoomSnap when zoomSnap > 0', () => {
			container.style.height = height;
			map.options.zoomSnap = 0.5;
			expect(map.getBoundsZoom(bounds, false, padding)).to.be.equal(19.5);
			map.options.zoomSnap = 0.2;
			expect(map.getBoundsZoom(bounds, false, padding)).to.be.equal(19.6);
			map.options.zoomSnap = 0;
			expect(map.getBoundsZoom(bounds, false, padding)).to.be.within(19.6864560, 19.6864561);
		});

		it('does not snap one step too far when the zoom is a multiple of a fractional zoomSnap', () => {
			container.style.width = container.style.height = '400px';
			map.options.zoomSnap = 0.1;
			map.setView([0, 0], 5.3);
			expect(map.getBoundsZoom(map.getBounds())).to.be.closeTo(5.3, 1e-9);

			map.options.zoomSnap = 0.3;
			map.setView([0, 0], 2.1, {animate: false});
			expect(map.getBoundsZoom(map.getBounds(), true)).to.be.closeTo(2.1, 1e-9);
		});

		it('getBoundsZoom does not return Infinity when projected SE - NW has negative components', () => {
			container.style.height = '';
			container.style.width = '';
			map.setZoom(16);
			const bounds = new LatLngBounds(
				[62.18475569507688, 6.926335173954951],
				[62.140483526511694, 6.923933370740089]);
			const padding = new Point(-50, -50);

			// control case: default crs
			let boundsZoom = map.getBoundsZoom(bounds, false, padding);
			expect(boundsZoom).to.eql(9);

			// test case: EPSG:25833 (mocked, for simplicity)
			// The following coordinates are bounds projected with proj4leaflet crs = EPSG:25833', '+proj=utm +zone=33 +ellps=GRS80 +units=m +no_defs
			const crsMock = sinon.mock(map.options.crs);
			crsMock.expects('latLngToPoint')
				.withExactArgs(bounds.getNorthWest(), 16)
				.returns(new Point(7800503.059925064, 6440062.353052008));
			crsMock.expects('latLngToPoint')
				.withExactArgs(bounds.getSouthEast(), 16)
				.returns(new Point(7801987.203481699, 6425186.447901004));
			// the other two corners stay inside the box of these two
			crsMock.expects('latLngToPoint')
				.withExactArgs(bounds.getNorthEast(), 16)
				.returns(new Point(7801987.203481699, 6440062.353052008));
			crsMock.expects('latLngToPoint')
				.withExactArgs(bounds.getSouthWest(), 16)
				.returns(new Point(7800503.059925064, 6425186.447901004));
			boundsZoom = map.getBoundsZoom(bounds, false, padding);
			crsMock.restore();

			crsMock.verify(); // ensure that latLngToPoint was called with expected args
			expect(boundsZoom).to.eql(7); // result expected for EPSG:25833
		});

		it('returns the min zoom when padding is larger than the map', () => {
			container.style.height = height;
			container.style.width = '1024px';
			const big = new Point(2000, 2000);
			expect(map.getBoundsZoom(wideBounds, false, big)).to.equal(map.getMinZoom());
		});

		it('respects the \'inside\' parameter', () => {
			container.style.height = height;
			container.style.width = '1024px'; // Make sure the width is defined
			expect(map.getBoundsZoom(wideBounds, false, padding)).to.be.equal(17);
			expect(map.getBoundsZoom(wideBounds, true, padding)).to.be.equal(20);
		});

		it('fits all four corners when the projection rotates the axes (#5246)', () => {
			map.remove();
			container.style.width = container.style.height = '400px';
			map = new LeafletMap(container, {crs: RotatedCRS, zoomSnap: 0});
			// the height of a rotated 10x2 rectangle spans from its sw to its ne corner
			expect(map.getBoundsZoom([[0, 0], [10, 2]])).to.be.closeTo(Math.log2(400 / (10 * cos + 2 * sin)), 1e-9);
		});
	});

	describe('#setMaxBounds', () => {
		it('aligns pixel-wise map view center with maxBounds center if it cannot move view bounds inside maxBounds (#1908)', () => {
			// large view, cannot fit within maxBounds
			container.style.width = container.style.height = '1000px';
			// maxBounds
			const bounds = new LatLngBounds([51.5, -0.05], [51.55, 0.05]);
			map.setMaxBounds(bounds, {animate: false});
			// set view outside
			map.setView(new LatLng([53.0, 0.15]), 12, {animate: false});
			// get center of bounds in pixels
			const boundsCenter = map.project(bounds.getCenter()).round();
			expect(map.project(map.getCenter()).round()).to.eql(boundsCenter);
		});

		it('moves map view within maxBounds by changing one coordinate', () => {
			// small view, can fit within maxBounds
			container.style.width = container.style.height = '200px';
			// maxBounds
			const bounds = new LatLngBounds([51, -0.2], [52, 0.2]);
			map.setMaxBounds(bounds, {animate: false});
			// set view outside maxBounds on one direction only
			// leaves untouched the other coordinate (that is not already centered)
			const initCenter = [53.0, 0.1];
			map.setView(new LatLng(initCenter), 16, {animate: false});
			// one pixel coordinate hasn't changed, the other has
			const pixelCenter = map.project(map.getCenter()).round();
			const pixelInit = map.project(initCenter).round();
			expect(pixelCenter.x).to.eql(pixelInit.x);
			expect(pixelCenter.y).not.to.eql(pixelInit.y);
			// the view is inside the bounds
			expect(bounds.contains(map.getBounds())).to.be.true;
		});

		it('lets the view reach every corner when the projection rotates the axes (#7650)', () => {
			map.remove();
			container.style.width = container.style.height = '400px';
			map = new LeafletMap(container, {crs: RotatedCRS, maxBounds: [[0, 0], [10, 2]]});
			// inside the bounds, but outside the box of the projected north-east and south-west corners
			map.setView([6, 1], 7, {animate: false});
			expect(map.getCenter()).to.be.nearLatLng([6, 1]);
			// a view outside is still moved inside the box of all four projected corners
			map.setView([6, 10], 7, {animate: false});
			const b = map.options.maxBounds,
			box = new Bounds([b.getNorthWest(), b.getNorthEast(), b.getSouthEast(), b.getSouthWest()].map(c => map.project(c)));
			// give or take the pixel rounding of the map position
			expect(new Bounds(box.min.subtract([2, 2]), box.max.add([2, 2])).contains(map.getPixelBounds())).to.be.true;
		});

		it('remove listeners when called without arguments', (done) => {
			new TileLayer('', {minZoom: 0, maxZoom: 20}).addTo(map);
			container.style.width = container.style.height = '500px';
			const bounds = new LatLngBounds([51.5, -0.05], [51.55, 0.05]);
			map.setMaxBounds(bounds, {animate: false});
			map.setMaxBounds();
			// set view outside
			const center = new LatLng([0, 0]);
			map.once('moveend', () => {
				expect(center.equals(map.getCenter())).to.be.true;
				done();
			});
			map.setView(center, 18, {animate: false});
		});

		it('does not try to remove listeners if it wasn\'t set before', () => {
			new TileLayer('', {minZoom: 0, maxZoom: 20}).addTo(map);
			container.style.width = container.style.height = '500px';
			const bounds = new LatLngBounds([51.5, -0.05], [51.55, 0.05]);
			map.off = sinon.spy();
			map.setMaxBounds(bounds, {animate: false});
			expect(map.off.called).not.to.be.true;
		});

		it('avoid subpixel / floating point related wobble (#8532)', () => {
			map.setView([50.450036, 30.5241361], 13);

			const spy = sinon.spy();
			map.on('movestart', spy);
			map.setMaxBounds(map.getBounds());

			expect(spy.called).to.be.false;
		});
	});

	describe('#setMinZoom and #setMaxZoom', () => {
		describe('when map is not loaded', () => {
			it('change min and max zoom but not zoom', () => {
				map.setZoom(2);
				map.setMinZoom(3);

				expect(map.getZoom()).to.eql(2);
				expect(map.getMinZoom()).to.eql(3);

				map.setMaxZoom(7);

				expect(map.getZoom()).to.eql(2);
				expect(map.getMaxZoom()).to.eql(7);
			});

			it('do not fire \'zoomlevelschange\'', () => {
				const spy = sinon.spy();
				map.on('zoomlevelschange', spy);

				map.setZoom(5);
				map.setMinZoom(3);
				map.setMaxZoom(7);

				expect(map.getZoom()).to.eql(5);
				expect(map.getMinZoom()).to.eql(3);
				expect(map.getMaxZoom()).to.eql(7);

				expect(spy.called).to.be.false;
			});
		});

		describe('when map is loaded', () => {
			let spy;

			beforeEach(() => {
				map.setView([0, 0], 4); // loads map

				spy = sinon.spy();
				map.on('zoomlevelschange', spy);
			});

			it('do not fire \'zoomlevelschange\' if zoom level did not change', () => {
				map.setMinZoom(2);
				map.setMaxZoom(7);

				expect(map.getZoom()).to.eql(4);
				expect(map.getMinZoom()).to.eql(2);
				expect(map.getMaxZoom()).to.eql(7);
				expect(spy.calledTwice).to.be.true;

				const postSpy = sinon.spy();
				map.on('zoomlevelschange', postSpy);

				map.setMinZoom(2);
				map.setMaxZoom(7);

				expect(postSpy.called).to.be.false;
			});
		});

		it('reset min/max zoom if set to undefined or missing param', () => {
			map.setMinZoom(undefined);
			map.setMaxZoom();

			expect(map.options.minZoom).to.equal(undefined);
			expect(map.options.maxZoom).to.equal(undefined);

			expect(map.getMinZoom()).to.equal(0); // min layer zoom used instead
			expect(map.getMaxZoom()).to.equal(Infinity); // max layer zoom used instead
		});

		it('allow infinity to be passed', () => {
			map.setMinZoom(Infinity);
			map.setMaxZoom(Infinity);

			expect(map.getMinZoom()).to.equal(Infinity);
			expect(map.getMaxZoom()).to.equal(Infinity);
		});
	});

	describe('#getMinZoom and #getMaxZoom', () => {
		describe('#getMinZoom', () => {
			it('returns 0 if not set by Map options or TileLayer options', () => {
				expect(map.getMinZoom()).to.equal(0);
			});
		});

		it('minZoom and maxZoom options overrides any minZoom and maxZoom set on layers', () => {
			removeMapContainer(map, container);
			container = createContainer();
			map = new LeafletMap(container, {minZoom: 2, maxZoom: 20});

			new TileLayer('', {minZoom: 4, maxZoom: 10}).addTo(map);
			new TileLayer('', {minZoom: 6, maxZoom: 17}).addTo(map);
			new TileLayer('', {minZoom: 0, maxZoom: 22}).addTo(map);

			expect(map.getMinZoom()).to.equal(2);
			expect(map.getMaxZoom()).to.equal(20);
		});

		it('layer minZoom overrides map zoom if map has no minZoom set and layer minZoom is bigger than map zoom', () => {
			removeMapContainer(map, container);
			container = createContainer();
			map = new LeafletMap(container, {zoom: 10});

			new TileLayer('', {minZoom: 15}).addTo(map);

			expect(map.getMinZoom()).to.equal(15);
		});

		it('layer maxZoom overrides map zoom if map has no maxZoom set and layer maxZoom is smaller than map zoom', () => {
			removeMapContainer(map, container);
			container = createContainer();
			map = new LeafletMap(container, {zoom: 20});

			new TileLayer('', {maxZoom: 15}).addTo(map);

			expect(map.getMaxZoom()).to.equal(15);
		});

		it('map\'s zoom is adjusted to layer\'s minZoom even if initialized with smaller value', () => {
			removeMapContainer(map, container);
			container = createContainer();
			map = new LeafletMap(container, {zoom: 10});

			new TileLayer('', {minZoom: 15}).addTo(map);

			expect(map.getZoom()).to.equal(15);
		});

		it('map\'s zoom is adjusted to layer\'s maxZoom even if initialized with larger value', () => {
			removeMapContainer(map, container);
			container = createContainer();
			map = new LeafletMap(container, {zoom: 20});

			new TileLayer('', {maxZoom: 15}).addTo(map);

			expect(map.getZoom()).to.equal(15);
		});
	});

	describe('#addHandler', () => {
		function getHandler(callback = () => {}) {
			class CustomHandler extends Handler {
				addHooks() {
					DomEvent.on(window, 'click', this.handleClick, this);
				}

				removeHooks() {
					DomEvent.off(window, 'click', this.handleClick, this);
				}

				handleClick = callback;
			}
			return CustomHandler;
		}

		it('checking enabled method', () => {
			map.addHandler('clickHandler', getHandler());

			expect(map.clickHandler.enabled()).to.eql(false);

			map.clickHandler.enable();
			expect(map.clickHandler.enabled()).to.eql(true);

			map.clickHandler.disable();
			expect(map.clickHandler.enabled()).to.eql(false);
		});

		it('automatically enabled, when has a property named the same as the handler', () => {
			map.remove();
			map = new LeafletMap(container, {clickHandler: true});

			map.addHandler('clickHandler', getHandler());

			expect(map.clickHandler.enabled()).to.eql(true);
		});

		it('checking handling events when enabled/disabled', () => {
			const spy = sinon.spy();
			map.addHandler('clickHandler', getHandler(spy));

			UIEventSimulator.fire('click', window);
			UIEventSimulator.fire('click', window);
			expect(spy.called).not.to.be.true;

			map.clickHandler.enable();

			UIEventSimulator.fire('click', window);
			expect(spy.called).to.be.true;

			map.clickHandler.disable();

			UIEventSimulator.fire('click', window);
			expect(spy.callCount).to.eql(1);
		});

		it('adds a handler from an init hook after the built-in ones', () => {
			class MyMap extends LeafletMap {}
			MyMap.mergeOptions({clickHandler: true});
			MyMap.addInitHook('addHandler', 'clickHandler', getHandler());

			map.remove();
			map = new MyMap(container);

			expect(map.clickHandler.enabled()).to.be.true;
			expect(map.dragging.enabled()).to.be.true;
			expect(map._handlers.at(-1)).to.equal(map.clickHandler);
		});
	});

	describe('createPane', () => {
		it('create a new pane to mapPane when container not specified', () => {
			map.createPane('controlPane');

			expect(map.getPane('controlPane').className).to.eql('leaflet-pane leaflet-control-pane');
		});

		it('create a new pane to container specified', () => {
			map.createPane('controlPane', map.getPane('tooltipPane'));

			expect(map.getPane('controlPane').parentElement.className).to.eql(
				'leaflet-pane leaflet-tooltip-pane');
		});

		it('create a new pane to mapPane when container is invalid', () => {
			map.createPane('controlPane', undefined);

			expect(map.getPane('controlPane').parentElement.className).to.eql(
				'leaflet-pane leaflet-map-pane');
		});

		it('replace same named pane', () => {
			const overlayPane = map.getPane('overlayPane');

			map.createPane('overlayPane');

			expect(map.getPane('overlayPane')).to.not.equal(overlayPane);
		});
	});

	describe('#getPane', () => {
		it('return pane by String', () => {
			expect(map.getPane('tilePane').className).to.eql('leaflet-pane leaflet-tile-pane');
		});

		it('return pane by pane', () => {

			expect(map.getPane(map.getPanes()['shadowPane']).className).to.eql(
				'leaflet-pane leaflet-shadow-pane');
		});

		it('return empty pane when not found', () => {
			expect(map.getPane('foo bar')).to.eql(undefined);
		});
	});

	describe('#getPanes', () => {
		it('return all default panes', () => {
			const keys = Object.keys(map.getPanes());

			expect(keys).to.eql(
				['mapPane', 'tilePane', 'overlayPane', 'shadowPane', 'markerPane', 'tooltipPane', 'popupPane']);
		});

		it('return empty pane when map deleted', () => {
			const map2 = new LeafletMap(document.createElement('div'));
			map2.remove();

			expect(map2.getPanes()).to.eql({});
		});
	});

	describe('#getContainer', () => {
		it('return container object', () => {
			expect(map.getContainer()._leaflet_id).to.be.ok;
		});

		it('return undefined on empty container id', () => {
			const container2 = createContainer();
			const map2 = new LeafletMap(container2);
			map2.remove(); // clean up

			expect(map2.getContainer()._leaflet_id).to.eql(undefined);
		});
	});

	describe('#getSize', () => {
		it('return map size in pixels', () => {
			expect(map.getSize()).to.eql(new Point(400, 400));
		});

		it('return map size if not specified', () => {
			const map2 = new LeafletMap(document.createElement('div'));

			expect(map2.getSize()).to.eql(new Point(0, 0));

			map2.remove(); // clean up
		});

		it('return map size if 0x0 pixels', () => {
			container.style.width = '0px';
			container.style.height = '0px';

			expect(map.getSize()).to.eql(new Point(0, 0));
		});

		it('return new pixels on change', () => {
			container.style.width = '300px';

			expect(map.getSize()).to.eql(new Point(300, 400));
		});

		it('return clone of size object from map', () => {
			expect(map.getSize()).to.not.equal(map._size);
		});

		it('return previous size on empty map', () => {
			const container2 = createContainer();
			const map2 = new LeafletMap(container2);

			map2.remove(); // clean up

			expect(map2.getSize()).to.eql(new Point(400, 400));
		});
	});

	describe('#getPixelBounds', () => {
		beforeEach(() => {
			map.setView([0, 0], 0); // load map
		});

		it('return map bounds in pixels', () => {
			expect(map.getPixelBounds()).to.eql(new Bounds([-72, -72], [328, 328]));
		});

		it('return changed map bounds if really zoomed in', () => {
			map.setZoom(20);

			expect(map.getPixelBounds()).to.eql(new Bounds([134217528, 134217528], [134217928, 134217928]));
		});

		it('return new pixels on view change', () => {
			map.setView([50, 50], 5);

			expect(map.getPixelBounds()).to.eql(new Bounds([5034, 2578], [5434, 2978]));
		});

		it('throw error if center and zoom were not set / map not loaded', () => {
			const container2 = createContainer();
			const map2 = new LeafletMap(container2);

			expect(() => map2.getPixelBounds()).to.throw('Set map center and zoom first.');

			removeMapContainer(map2, container2);
		});
	});

	describe('#getPixelOrigin', () => {
		beforeEach(() => {
			map.setView([0, 0], 0); // load map
		});

		it('return pixel origin', () => {
			expect(map.getPixelOrigin()).to.eql(new Point(-72, -72));
		});

		it('return new pixels on view change', () => {
			map.setView([50, 50], 5);

			expect(map.getPixelOrigin()).to.eql(new Point(5034, 2578));
		});

		it('return changed map bounds if really zoomed in', () => {
			map.setZoom(20);

			expect(map.getPixelOrigin()).to.eql(new Point(134217528, 134217528));
		});

		it('throw error if center and zoom were not set / map not loaded', () => {
			const container2 = createContainer();
			const map2 = new LeafletMap(container2);

			expect(() => map2.getPixelOrigin()).to.throw('Set map center and zoom first.');

			removeMapContainer(map2, container2);
		});
	});

	describe('#getPixelWorldBounds', () => {
		it('return map bounds in pixels', () => {
			expect(map.getPixelWorldBounds()).to.eql(new Bounds(
				[5.551115123125783e-17, 5.551115123125783e-17], [1, 1]));
		});

		it('return changed map bounds if really zoomed in', () => {
			map.setZoom(20);

			expect(map.getPixelWorldBounds()).to.eql(new Bounds(
				[1.4901161193847656e-8, 1.4901161193847656e-8], [268435456, 268435456]));
		});

		it('return new pixels on zoom change', () => {
			map.setZoom(5);

			expect(map.getPixelWorldBounds()).to.eql(new Bounds(
				[4.547473508864641e-13, 4.547473508864641e-13], [8192, 8192]));

			map.setView([0, 0]);

			// view does not change pixel world bounds
			expect(map.getPixelWorldBounds()).to.eql(new Bounds(
				[4.547473508864641e-13, 4.547473508864641e-13], [8192, 8192]));
		});

		it('return infinity bounds on infinity zoom', () => {
			map.setZoom(Infinity);

			expect(map.getPixelWorldBounds()).to.eql(new Bounds(
				[Infinity, Infinity], [Infinity, Infinity]));
		});
	});

	describe('#hasLayer', () => {
		it('throws when called without proper argument', () => {
			const hasLayer = map.hasLayer.bind(map);
			expect(() => hasLayer(new Layer())).to.not.throw(); // control case

			expect(() => hasLayer(undefined)).to.throw();
			expect(() => hasLayer(null)).to.throw();
			expect(() => hasLayer(false)).to.throw();
			expect(() => hasLayer()).to.throw();
		});
	});

	function layerSpy() {
		const layer = new Layer();
		layer.onAdd = sinon.spy();
		layer.onRemove = sinon.spy();
		return layer;
	}

	describe('#addLayer', () => {
		it('calls layer.onAdd immediately if the map is ready', () => {
			const layer = layerSpy();
			map.setView([0, 0], 0);
			map.addLayer(layer);
			expect(layer.onAdd.called).to.be.true;
		});

		it('calls layer.onAdd when the map becomes ready', () => {
			const layer = layerSpy();
			map.addLayer(layer);
			expect(layer.onAdd.called).not.to.be.true;
			map.setView([0, 0], 0);
			expect(layer.onAdd.called).to.be.true;
		});

		it('does not call layer.onAdd if the layer is removed before the map becomes ready', () => {
			const layer = layerSpy();
			map.addLayer(layer);
			map.removeLayer(layer);
			map.setView([0, 0], 0);
			expect(layer.onAdd.called).not.to.be.true;
		});

		it('fires a layeradd event immediately if the map is ready', () => {
			const layer = layerSpy(),
			spy = sinon.spy();
			map.on('layeradd', spy);
			map.setView([0, 0], 0);
			map.addLayer(layer);
			expect(spy.called).to.be.true;
		});

		it('fires a layeradd event when the map becomes ready', () => {
			const layer = layerSpy(),
			spy = sinon.spy();
			map.on('layeradd', spy);
			map.addLayer(layer);
			expect(spy.called).not.to.be.true;
			map.setView([0, 0], 0);
			expect(spy.called).to.be.true;
		});

		it('does not fire a layeradd event if the layer is removed before the map becomes ready', () => {
			const layer = layerSpy(),
			spy = sinon.spy();
			map.on('layeradd', spy);
			map.addLayer(layer);
			map.removeLayer(layer);
			map.setView([0, 0], 0);
			expect(spy.called).not.to.be.true;
		});

		it('adds the layer before firing layeradd', (done) => {
			const layer = layerSpy();
			map.on('layeradd', () => {
				expect(map.hasLayer(layer)).to.be.true;
				done();
			});
			map.setView([0, 0], 0);
			map.addLayer(layer);
		});

		it('throws if adding something which is not a layer', () => {
			const control = new LayersControl();
			expect(() => {
				map.addLayer(control);
			}).to.throw();
		});

		describe('When the first layer is added to a map', () => {
			it('fires a zoomlevelschange event', () => {
				const spy = sinon.spy();
				map.on('zoomlevelschange', spy);
				expect(spy.called).not.to.be.true;
				new TileLayer('', {minZoom: 0, maxZoom: 10}).addTo(map);
				expect(spy.called).to.be.true;
			});

			it('fires a zoomlevelschange event if the layer only limits the minimum zoom', () => {
				const spy = sinon.spy();
				map.setView([0, 0], 3);
				map.on('zoomlevelschange', spy);
				const layer = new GridLayer({minZoom: 3}).addTo(map);
				expect(spy.calledOnce).to.be.true;
				expect(map.zoomControl._zoomOutButton.getAttribute('aria-disabled')).to.equal('true');

				map.removeLayer(layer);
				expect(spy.calledTwice).to.be.true;
				expect(map.zoomControl._zoomOutButton.getAttribute('aria-disabled')).to.equal('false');
			});
		});

		describe('when a new layer with greater zoomlevel coverage than the current layer is added to a map', () => {
			it('fires a zoomlevelschange event', () => {
				const spy = sinon.spy();
				new TileLayer('', {minZoom: 0, maxZoom: 10}).addTo(map);
				map.on('zoomlevelschange', spy);
				expect(spy.called).not.to.be.true;
				new TileLayer('', {minZoom: 0, maxZoom: 15}).addTo(map);
				expect(spy.called).to.be.true;
			});
		});

		describe('when a new layer with the same or lower zoomlevel coverage as the current layer is added to a map', () => {
			it('fires no zoomlevelschange event', () => {
				const spy = sinon.spy();
				new TileLayer('', {minZoom: 0, maxZoom: 10}).addTo(map);
				map.on('zoomlevelschange', spy);
				expect(spy.called).not.to.be.true;
				new TileLayer('', {minZoom: 0, maxZoom: 10}).addTo(map);
				expect(spy.called).not.to.be.true;
				new TileLayer('', {minZoom: 0, maxZoom: 5}).addTo(map);
				expect(spy.called).not.to.be.true;
			});
		});
	});

	describe('#removeLayer', () => {
		it('calls layer.onRemove if the map is ready', () => {
			const layer = layerSpy();
			map.setView([0, 0], 0);
			map.addLayer(layer);
			map.removeLayer(layer);
			expect(layer.onRemove.called).to.be.true;
		});

		it('does not call layer.onRemove if the layer was not added', () => {
			const layer = layerSpy();
			map.setView([0, 0], 0);
			map.removeLayer(layer);
			expect(layer.onRemove.called).not.to.be.true;
		});

		it('does not call layer.onRemove if the map is not ready', () => {
			const layer = layerSpy();
			map.addLayer(layer);
			map.removeLayer(layer);
			expect(layer.onRemove.called).not.to.be.true;
		});

		it('fires a layerremove event if the map is ready', () => {
			const layer = layerSpy(),
			spy = sinon.spy();
			map.on('layerremove', spy);
			map.setView([0, 0], 0);
			map.addLayer(layer);
			map.removeLayer(layer);
			expect(spy.called).to.be.true;
		});

		it('does not fire a layerremove if the layer was not added', () => {
			const layer = layerSpy(),
			spy = sinon.spy();
			map.on('layerremove', spy);
			map.setView([0, 0], 0);
			map.removeLayer(layer);
			expect(spy.called).not.to.be.true;
		});

		it('does not fire a layerremove if the map is not ready', () => {
			const layer = layerSpy(),
			spy = sinon.spy();
			map.on('layerremove', spy);
			map.addLayer(layer);
			map.removeLayer(layer);
			expect(spy.called).not.to.be.true;
		});

		it('removes the layer before firing layerremove', (done) => {
			const layer = layerSpy();
			map.on('layerremove', () => {
				expect(map.hasLayer(layer)).not.to.be.true;
				done();
			});
			map.setView([0, 0], 0);
			map.addLayer(layer);
			map.removeLayer(layer);
		});

		it('supports adding and removing a tile layer without initializing the map', () => {
			const layer = new TileLayer('');
			map.addLayer(layer);
			map.removeLayer(layer);
		});

		it('supports adding and removing a grid layer on an initialized map', () => {
			map.setView([0, 0], 18);
			const layer = new GridLayer();
			map.addLayer(layer);
			map.removeLayer(layer);
		});

		describe('when the last tile layer on a map is removed', () => {
			it('fires a zoomlevelschange event', () => {
				map.setView([0, 0], 0);
				const spy = sinon.spy();
				const tl = new TileLayer('', {minZoom: 0, maxZoom: 10}).addTo(map);

				map.on('zoomlevelschange', spy);
				expect(spy.called).not.to.be.true;
				map.removeLayer(tl);
				expect(spy.called).to.be.true;
			});
		});

		describe('when a tile layer is removed from a map and it had greater zoom level coverage than the remainding layer', () => {
			it('fires a zoomlevelschange event', () => {
				map.setView([0, 0], 0);
				new TileLayer('', {minZoom: 0, maxZoom: 10}).addTo(map);
				const spy = sinon.spy(),
				t2 = new TileLayer('', {minZoom: 0, maxZoom: 15}).addTo(map);

				map.on('zoomlevelschange', spy);
				expect(spy.called).to.be.false;
				map.removeLayer(t2);
				expect(spy.called).to.be.true;
			});
		});

		describe('when a tile layer is removed from a map it and it had lesser or the same zoom level coverage as the remainding layer(s)', () => {
			it('fires no zoomlevelschange event', () => {
				map.setView([0, 0], 0);
				const spy = sinon.spy(),
				t1 = new TileLayer('', {minZoom: 0, maxZoom: 10}).addTo(map),
				t2 = new TileLayer('', {minZoom: 0, maxZoom: 10}).addTo(map),
				t3 = new TileLayer('', {minZoom: 0, maxZoom: 5}).addTo(map);

				map.on('zoomlevelschange', spy);
				map.removeLayer(t2);
				expect(spy.called).to.be.false;
				map.removeLayer(t3);
				expect(spy.called).to.be.false;
				map.removeLayer(t1);
				expect(spy.called).to.be.true;
			});
		});
	});

	describe('#eachLayer', () => {
		it('returns self', () => {
			expect(map.eachLayer(Util.falseFn)).to.equal(map);
		});

		it('calls the provided function for each layer', () => {
			const t1 = new TileLayer('').addTo(map),
			t2 = new TileLayer('').addTo(map),
			spy = sinon.spy();

			map.eachLayer(spy);

			expect(spy.callCount).to.eql(2);
			expect(spy.firstCall.args).to.eql([t1]);
			expect(spy.secondCall.args).to.eql([t2]);
		});

		it('calls the provided function with the provided context', () => {
			const spy = sinon.spy();
			new TileLayer('').addTo(map);

			map.eachLayer(spy, map);

			expect(spy.alwaysCalledOn(map)).to.be.true;
		});
	});

	describe('#invalidateSize', () => {
		const origWidth = 100;
		let clock;

		beforeEach(() => {
			container.style.height = '100px';
			container.style.width = `${origWidth}px`;
			map.setView([0, 0], 0);
			map.invalidateSize({pan: false});
			clock = sinon.useFakeTimers({
				toFake: ['setTimeout', 'clearTimeout', 'Date']
			});
		});

		afterEach(() => {
			clock.restore();
		});

		it('pans by the right amount when growing in 1px increments', () => {
			container.style.width = `${origWidth + 1}px`;
			map.invalidateSize();
			expect(map._getMapPanePos().x).to.equal(1);

			container.style.width = `${origWidth + 2}px`;
			map.invalidateSize();
			expect(map._getMapPanePos().x).to.equal(1);

			container.style.width = `${origWidth + 3}px`;
			map.invalidateSize();
			expect(map._getMapPanePos().x).to.equal(2);
		});

		it('pans by the right amount when shrinking in 1px increments', () => {
			container.style.width = `${origWidth - 1}px`;
			map.invalidateSize();
			expect(map._getMapPanePos().x).to.equal(0);

			container.style.width = `${origWidth - 2}px`;
			map.invalidateSize();
			expect(map._getMapPanePos().x).to.equal(-1);

			container.style.width = `${origWidth - 3}px`;
			map.invalidateSize();
			expect(map._getMapPanePos().x).to.equal(-1);
		});

		it('pans back to the original position after growing by an odd size and back', () => {
			container.style.width = `${origWidth + 5}px`;
			map.invalidateSize();

			container.style.width = `${origWidth}px`;
			map.invalidateSize();

			expect(map._getMapPanePos().x).to.equal(0);
		});

		it('emits no move event if the size has not changed', () => {
			const spy = sinon.spy();
			map.on('move', spy);

			map.invalidateSize();

			expect(spy.called).not.to.be.true;
		});

		it('emits a move event if the size has changed', () => {
			const spy = sinon.spy();
			map.on('move', spy);

			container.style.width = `${origWidth + 5}px`;
			map.invalidateSize();

			expect(spy.called).to.be.true;
		});

		it('emits a moveend event if the size has changed', () => {
			const spy = sinon.spy();
			map.on('moveend', spy);

			container.style.width = `${origWidth + 5}px`;
			map.invalidateSize();

			expect(spy.called).to.be.true;
		});

		it('emits resize, move and moveend events if the size has changed without moving the center pixel', () => {
			const resize = sinon.spy(), move = sinon.spy(), moveend = sinon.spy();
			map.on({resize, move, moveend});

			container.style.width = `${origWidth - 1}px`;
			map.invalidateSize();

			expect(resize.calledOnce).to.be.true;
			expect(resize.firstCall.args[0].newSize.x).to.equal(origWidth - 1);
			expect(move.calledOnce).to.be.true;
			expect(moveend.calledOnce).to.be.true;
		});

		it('debounces the moveend event if the debounceMoveend option is given', () => {
			const spy = sinon.spy();
			map.on('moveend', spy);

			container.style.width = `${origWidth + 5}px`;
			map.invalidateSize({debounceMoveend: true});

			expect(spy.called).not.to.be.true;

			clock.tick(200);

			expect(spy.called).to.be.true;
		});

		it('correctly adjusts for new container size when view is set during map initialization (#6165)', () => {
			// Use a newly initialized map
			map.remove();

			const center = [0, 0];

			// The edge case is only if view is set directly during map initialization
			map = new LeafletMap(container, {
				center,
				zoom: 0
			});

			// Change the container size
			container.style.width = '600px';

			// The map should not be aware yet of container size change,
			// otherwise the next invalidateSize will not be able to
			// compute the size difference
			expect(map.getSize().x).to.equal(100);
			expect(map.latLngToContainerPoint(center).x).to.equal(50);

			// Now notifying the map that the container size has changed,
			// it should return new values and correctly position coordinates
			map.invalidateSize();

			expect(map.getSize().x).to.equal(600);
			expect(map.latLngToContainerPoint(center).x).to.equal(300);
		});

		// resolves once the map's own observer would have seen the resize and run its deferred invalidateSize
		function resizeObserved(el) {
			return new Promise((resolve) => {
				const observer = new ResizeObserver(() => {
					observer.disconnect();
					requestAnimationFrame(() => requestAnimationFrame(resolve));
				});
				observer.observe(el);
			});
		}

		it('auto invalidateSize after container resize', (done) => {
			map.once('resize', () => done());
			map.getContainer().style.width = '200px';
		});

		it('disables auto invalidateSize', async () => {
			clock.restore();
			map.remove();

			map = new LeafletMap(container, {
				center: [0, 0],
				zoom: 0,
				trackResize: false
			});

			const spy = sinon.spy();
			map.invalidateSize = spy;

			map.getContainer().style.width = '200px';
			await resizeObserved(container);

			expect(spy.called).to.be.false;
		});

		it('makes sure that auto invalidateSize is removed', async () => {
			clock.restore();
			map.remove();

			const spy = sinon.spy();
			map.invalidateSize = spy;
			map = null;

			container.style.width = '200px';
			await resizeObserved(container);

			expect(spy.called).to.be.false;
		});
	});

	describe('#flyTo', () => {
		beforeEach(() => {
			container.style.width = '800px';
			container.style.height = '600px';
			container.style.visibility = 'hidden';
		});

		it('move to requested center and zoom, and call zoomend once', (done) => {
			const newCenter = new LatLng(10, 11),
			newZoom = 12;
			map.setView([0, 0], 0);
			const zoomend = sinon.spy();
			map.on('zoomend', zoomend);
			map.once('moveend', () => {
				expect(map.getCenter()).to.eqlLatLng(newCenter);
				expect(map.getZoom()).to.eql(newZoom);
				expect(zoomend.calledOnce).to.be.true;
				done();
			});
			map.flyTo(newCenter, newZoom, {duration: 0.1});
		}, 10000);

		it('caps the automatic duration of a long flight', () => {
			map.setView([0, 0], 0);
			const clock = sinon.useFakeTimers({toFake: ['Date', 'requestAnimationFrame', 'cancelAnimationFrame']});
			const moveend = sinon.spy();
			map.on('moveend', moveend);

			map.flyTo([10, 11], 12, {animate: true, maxDuration: 0.1});
			clock.tick(64);
			expect(moveend.called).to.be.false;
			clock.tick(64);
			expect(moveend.calledOnce).to.be.true;
			expect(map.getCenter()).to.eqlLatLng([10, 11]);
			expect(map.getZoom()).to.equal(12);
		});

		it('does not stretch a short flight to maxDuration', () => {
			map.setView([0, 0], 0);
			const clock = sinon.useFakeTimers({toFake: ['Date', 'requestAnimationFrame', 'cancelAnimationFrame']});
			map.flyTo([0, 0], 1, {animate: true, maxDuration: 5});
			clock.tick(1000);
			expect(map.getZoom()).to.equal(1);
		});

		it('jumps to the target if the container has no size', () => {
			container.style.width = container.style.height = '0';
			map.setView([0, 0], 5);

			map.flyTo([10, 11], 6);

			expect(map.getCenter()).to.eqlLatLng([10, 11]);
			expect(map.getZoom()).to.eql(6);
		});

		it('flyTo start latlng == end latlng', (done) => {
			const dc = new LatLng(38.91, -77.04);
			map.setView(dc, 14);

			map.on('zoomend', () => {
				expect(map.getCenter()).to.eqlLatLng(dc);
				expect(map.getZoom()).to.eql(4);
				done();
			});

			map.flyTo(dc, 4, {duration: 0.1});
		}, 10000);

		it('flyTo should honour maxZoom', (done) => {
			const newCenter = new LatLng(10, 11),
			maxZoom = 20;
			map.options.maxZoom = maxZoom;

			map.setView([0, 0], 0);

			map.on('zoomend', () => {
				expect(map.getCenter()).to.eqlLatLng(newCenter);
				expect(map.getZoom()).to.eql(maxZoom);
				done();
			});

			map.flyTo(newCenter, 22, {animate: true, duration: 0.1});
		});

		it('flyTo should finish within maxBounds without a corrective pan (#9129)', async () => {
			const target = new LatLng(19, 19);
			map.options.maxBoundsViscosity = 1;
			map.setMaxBounds([[-20, -20], [20, 20]]);
			map.setView(target, 5, {animate: false});
			const expected = map.getCenter();
			map.setView([0, 0], 5, {animate: false});
			const movestart = sinon.spy();
			map.on('movestart', movestart);

			const actual = await new Promise((resolve) => {
				map.once('zoomend', () => resolve(map.getCenter()));
				map.flyTo(target, 5, {animate: true, duration: 0.1});
			});

			expect(map.project(actual)).to.be.near(map.project(expected));
			expect(movestart.calledOnce).to.be.true;
		});

		describe('subpixel positioning (#3194)', () => {
			const latlng = new LatLng(50.452, 30.525);
			let marker, grid;

			beforeEach(() => {
				map.setView([50.45, 30.52], 14, {animate: false});
				marker = new Marker(latlng).addTo(map);
				grid = new GridLayer().addTo(map);
			});

			// how far the marker and the current tile level are from their exact screen positions
			function maxError() {
				const zoom = map.getZoom(),
				topLeft = map.project(map.getCenter(), zoom).subtract(map.getSize().divideBy(2)),
				panePos = DomUtil.getPosition(map.getPane('mapPane')),
				level = grid._levels[grid._tileZoom],
				[, x, y] = level.el.style.transform.match(translateRe),
				markerError = DomUtil.getPosition(marker._icon).add(panePos).subtract(map.project(latlng, zoom).subtract(topLeft)),
				levelError = new Point(+x, +y).add(panePos)
					.subtract(level.origin.multiplyBy(map.getZoomScale(zoom, level.zoom)).subtract(topLeft));

				return Math.max(Math.abs(markerError.x), Math.abs(markerError.y), Math.abs(levelError.x), Math.abs(levelError.y));
			}

			function isSnapped() {
				const pos = DomUtil.getPosition(marker._icon);
				return pos.equals(pos.round()) && map.getPixelOrigin().equals(map.getPixelOrigin().round());
			}

			it('keeps layers at their exact screen position on every flyTo frame, snapping them at the end', () => {
				let error = 0, frames = 0;
				map.on('move', (e) => {
					if (e.flyTo) {
						error = Math.max(error, maxError());
						frames++;
					}
				});

				const clock = sinon.useFakeTimers({toFake: ['Date', 'requestAnimationFrame', 'cancelAnimationFrame']});
				const moveend = sinon.spy();
				map.once('moveend', moveend);
				map.flyTo([50.4502, 30.521], 14, {duration: 0.3});
				clock.tick(400);
				clock.restore();

				expect(moveend.calledOnce).to.be.true;
				expect(frames).to.be.above(5);
				expect(error).to.be.below(1e-3);
				expect(isSnapped()).to.be.true;
			});

			it('snaps layers when a flight is interrupted', () => {
				let frames = 0;
				map.on('move', (e) => {
					if (e.flyTo && ++frames === 5) {
						map._stop(); // what dragging does
					}
				});

				const clock = sinon.useFakeTimers({toFake: ['Date', 'requestAnimationFrame', 'cancelAnimationFrame']});
				map.flyTo([50.4502, 30.521], 15, {duration: 0.3});
				clock.tick(200);
				clock.restore();

				expect(map.getZoom() % 1).to.not.equal(0);
				expect(isSnapped()).to.be.true;
			});
		});

		it('should handle parameters leading to Math.log(sq) issue', (done) => {
			container.style.width = '1024px';
			container.style.height = '1024px';
			container.style.visibility = 'visible';

			const coordinatesA = new LatLng(59.0009, 60.0);
			const coordinatesB = new LatLng(59, 60.02);
			const bounds = new LatLngBounds([coordinatesA, coordinatesB]);
			const center = bounds.getCenter();

			map.fitBounds(bounds);

			map.on('zoomend', () => {
				expect(map.getCenter()).to.eqlLatLng(center);

				done();
			});

			map.flyTo(center, 11, {animate: true, duration: 0.1});
		});

		it('keeps tiles in place on a short same-zoom flight after a pan (#9438)', (done) => {
			container.style.visibility = 'visible';
			map.setView([50, 30], 18);

			const grid = new GridLayer();
			grid.createTile = () => document.createElement('div');
			grid.addTo(map);

			map.panBy([6, 4], {animate: false});

			map.once('moveend', () => {
				const {left, top} = container.getBoundingClientRect();
				for (const {el, coords} of Object.values(grid._tiles)) {
					const expected = map.latLngToContainerPoint(map.unproject(coords.multiplyBy(256), coords.z));
					const rect = el.getBoundingClientRect();
					expect(rect.left - left).to.be.closeTo(expected.x, 1);
					expect(rect.top - top).to.be.closeTo(expected.y, 1);
				}
				done();
			});

			// skip straight from the first frame to the last one, as when the flight is shorter than a frame
			const clock = sinon.useFakeTimers({toFake: ['Date']});
			map.flyTo([50, 30], 18);
			clock.tick(1000);
			clock.restore();
		});
	});

	describe('#zoomIn and #zoomOut', () => {
		const center = new LatLng(22, 33);
		beforeEach(() => {
			map.setView(center, 10);
		});

		it('zoomIn zooms by 1 zoom level by default', (done) => {
			map.once('zoomend', () => {
				expect(map.getZoom()).to.eql(11);
				expect(map.getCenter()).to.eqlLatLng(center);
				done();
			});
			map.zoomIn(null, {animate: false});
		});

		it('zoomOut zooms by 1 zoom level by default', (done) => {
			map.once('zoomend', () => {
				expect(map.getZoom()).to.eql(9);
				expect(map.getCenter()).to.eqlLatLng(center);
				done();
			});
			map.zoomOut(null, {animate: false});
		});

		it('zoomIn respects the zoomDelta option', (done) => {
			map.options.zoomSnap = 0.25;
			map.options.zoomDelta = 0.25;
			map.setView(center, 10);
			map.once('zoomend', () => {
				expect(map.getZoom()).to.eql(10.25);
				expect(map.getCenter()).to.eqlLatLng(center);
				done();
			});
			map.zoomIn(null, {animate: false});
		});

		it('zoomOut respects the zoomDelta option', (done) => {
			map.options.zoomSnap = 0.25;
			map.options.zoomDelta = 0.25;
			map.setView(center, 10);
			map.once('zoomend', () => {
				expect(map.getZoom()).to.eql(9.75);
				expect(map.getCenter()).to.eqlLatLng(center);
				done();
			});
			map.zoomOut(null, {animate: false});
		});

		it('zoomIn snaps to zoomSnap', (done) => {
			map.options.zoomSnap = 0.25;
			map.setView(center, 10);
			map.once('zoomend', () => {
				expect(map.getZoom()).to.eql(10.25);
				expect(map.getCenter()).to.eqlLatLng(center);
				done();
			});
			map.zoomIn(0.22, {animate: false});
		});

		it('zoomOut snaps to zoomSnap', (done) => {
			map.options.zoomSnap = 0.25;
			map.setView(center, 10);
			map.once('zoomend', () => {
				expect(map.getZoom()).to.eql(9.75);
				expect(map.getCenter()).to.eqlLatLng(center);
				done();
			});
			map.zoomOut(0.22, {animate: false});
		});
	});

	describe('#_getBoundsCenterZoom', () => {
		const center = new LatLng(50.5, 30.51);

		it('Returns valid center on empty bounds in uninitialized map', () => {
			// Edge case from #5153
			const centerAndZoom = map._getBoundsCenterZoom([center, center]);
			expect(centerAndZoom.center).to.eqlLatLng(center);
			expect(centerAndZoom.zoom).to.eql(Infinity);
		});
	});

	describe('#fitBounds', () => {
		const center = new LatLng(50.5, 30.51);
		const bounds = new LatLngBounds(new LatLng(1, 102), new LatLng(11, 122)),
		boundsCenter = bounds.getCenter();

		beforeEach(() => {
			// fitBounds needs a map container with non-null area
			container.style.width = container.style.height = '100px';
			map.setView(center, 15);
		});

		it('Snaps zoom level to integer by default', (done) => {
			map.once('zoomend', () => {
				expect(map.getZoom()).to.eql(2);
				expect(map.getCenter().equals(boundsCenter, 0.05)).to.eql(true);
				done();
			});
			map.fitBounds(bounds, {animate: false});
		});

		it('Snaps zoom to zoomSnap', (done) => {
			map.options.zoomSnap = 0.25;
			map.once('zoomend', () => {
				expect(map.getZoom()).to.eql(2.75);
				expect(map.getCenter().equals(boundsCenter, 0.05)).to.eql(true);
				done();
			});
			map.fitBounds(bounds, {animate: false});
		});

		it('can be called with an array', (done) => {
			map.once('zoomend', () => {
				expect(map.getZoom()).to.eql(2);
				expect(map.getCenter().equals(boundsCenter, 0.05)).to.eql(true);
				done();
			});
			const bounds = [[1, 102], [11, 122]];
			map.fitBounds(bounds, {animate: false});
		});

		it('throws an error with invalid bounds', () => {
			expect(() => {
				map.fitBounds(NaN);
			}).to.throw();
		});

		it('Fits to same scale and zoom', (done) => {
			const bounds = map.getBounds(),
			zoom = map.getZoom();
			map.once('moveend zoomend', () => {
				const newBounds = map.getBounds();
				expect(newBounds.getSouthWest()).to.nearLatLng(bounds.getSouthWest());
				expect(newBounds.getNorthEast()).to.nearLatLng(bounds.getNorthEast());
				expect(map.getZoom()).to.eql(zoom);
				done();
			});
			map.fitBounds(bounds, {animate: false});
		});

		it('Fits to small bounds from small zoom', (done) => {
			const bounds = new LatLngBounds([57.73, 11.93], [57.75, 11.95]),
			boundsCenter = bounds.getCenter();

			map.once('zoomend', () => {
				map.once('zoomend', () => {
					expect(map.getZoom()).to.eql(11);
					expect(map.getCenter().equals(boundsCenter, 0.05)).to.eql(true);
					done();
				});
				map.fitBounds(bounds);
			});

			map.setZoom(0);
		});

		it('Fits to large bounds from large zoom', (done) => {
			const bounds = new LatLngBounds([90, -180], [-90, 180]),
			boundsCenter = bounds.getCenter();

			map.once('zoomend', () => {
				map.once('zoomend', () => {
					expect(map.getZoom()).to.eql(0);
					expect(map.getCenter().equals(boundsCenter, 0.05)).to.eql(true);
					done();
				});
				map.fitBounds(bounds);
			});

			map.setZoom(22);
		});
	});

	describe('#fitBounds after layers set', () => {
		const center = new LatLng(22, 33),
		bounds = new LatLngBounds(new LatLng(1, 102), new LatLng(11, 122));

		beforeEach(() => {
			// fitBounds needs a map container with non-null area
			container.style.width = container.style.height = '100px';
		});

		it('Snaps to a number after adding tile layer', () => {
			map.addLayer(new TileLayer(''));
			expect(map.getZoom()).to.equal(undefined);
			map.fitBounds(bounds);
			expect(map.getZoom()).to.equal(2);
		});

		it('Snaps to a number after adding marker', () => {
			map.addLayer(new Marker(center));
			expect(map.getZoom()).to.equal(undefined);
			map.fitBounds(bounds);
			expect(map.getZoom()).to.equal(2);
		});

	});

	describe('#fitWorld', () => {
		const bounds = new LatLngBounds([90, -180], [-90, 180]),
		boundsCenter = bounds.getCenter();


		beforeEach(() => {
			// fitBounds needs a map container with non-null area
			container.style.width = container.style.height = '100px';
		});

		it('map zooms out to max view with default settings', () => {
			map.setZoom(5);
			map.fitWorld();

			expect(map.getZoom()).to.eql(0);
			expect(map.getCenter().equals(boundsCenter, 0.05)).to.eql(true);
		});
	});

	describe('#panInside', () => {
		let center,
		tl,
		tlPix;

		beforeEach(() => {
			container.style.height = container.style.width = '500px';
			map.setView(new LatLng([53.0, 0.15]), 12, {animate: false});
			center = map.getCenter().clone();
			tl = map.getBounds().getNorthWest();
			tlPix = map.getPixelBounds().min;
		});

		it('does not pan the map when the target is within bounds', () => {
			map.panInside(tl, {animate: false});
			expect(center).to.eql(map.getCenter());
		});

		it('pans the map when padding is provided and the target is within the border area', () => {
			const padding = [40, 20];
			let p = tlPix.add([30, 0]),	// Top-left
			distanceMoved;
			map.panInside(map.unproject(p), {padding, animate: false});
			distanceMoved = map.getPixelBounds().min.subtract(tlPix);
			expect(distanceMoved.equals(new Point(-10, -20))).to.eql(true);

			tlPix = map.getPixelBounds().min;
			p = [map.getPixelBounds().max.x - 10, map.getPixelBounds().min.y];	// Top-right
			map.panInside(map.unproject(p), {padding, animate: false});
			distanceMoved = map.getPixelBounds().min.subtract(tlPix);
			expect(distanceMoved.equals(new Point(30, -20))).to.eql(true);

			tlPix = map.getPixelBounds().min;
			p = [map.getPixelBounds().min.x + 35, map.getPixelBounds().max.y];	// Bottom-left
			map.panInside(map.unproject(p), {padding, animate: false});
			distanceMoved = map.getPixelBounds().min.subtract(tlPix);
			expect(distanceMoved.equals(new Point(-5, 20))).to.eql(true);

			tlPix = map.getPixelBounds().min;
			p = [map.getPixelBounds().max.x - 15, map.getPixelBounds().max.y]; // Bottom-right
			map.panInside(map.unproject(p), {padding, animate: false});
			distanceMoved = map.getPixelBounds().min.subtract(tlPix);
			expect(distanceMoved.equals(new Point(25, 20))).to.eql(true);
		});

		it('supports different padding values for each border', () => {
			const p = tlPix.add([40, 0]),	// Top-Left
			opts = {paddingTL: [60, 20], paddingBR: [10, 10], animate: false};
			map.panInside(map.unproject(p), opts);
			expect(center).to.eql(map.getCenter());

			const br = map.getPixelBounds().max;	// Bottom-Right
			map.panInside(map.unproject(new Point(br.x + 20, br.y)), opts);
			expect(center).to.not.eql(map.getCenter());
		});

		it('pans on both X and Y axes when the target is outside of the view area and both the point\'s coords are outside the bounds', () => {
			const p = map.unproject(tlPix.subtract([200, 200]));
			map.panInside(p, {animate: false});
			expect(map.getBounds().contains(p)).to.be.true;
			expect(map.getCenter().lng).to.not.eql(center.lng);
			expect(map.getCenter().lat).to.not.eql(center.lat);
		});

		it('pans only on the Y axis when the target\'s X coord is within bounds but the Y is not', () => {
			const p = new LatLng(tl.lat + 5, tl.lng);
			map.panInside(p, {animate: false});
			expect(map.getBounds().contains(p)).to.be.true;
			const dx = Math.abs(map.getCenter().lng - center.lng);
			expect(dx).to.be.lessThan(1.0E-9);
			expect(map.getCenter().lat).to.not.eql(center.lat);
		});

		it('pans only on the X axis when the target\'s Y coord is within bounds but the X is not', () => {
			const p = new LatLng(tl.lat, tl.lng - 5);
			map.panInside(p, 0, {animate: false});
			expect(map.getBounds().contains(p)).to.be.true;
			expect(map.getCenter().lng).to.not.eql(center.lng);
			const dy = map.getCenter().lat - center.lat;
			expect(dy).to.be.lessThan(1.0E-9);
		});

		it('pans correctly when padding takes up more than half the display bounds', () => {
			const oldCenter = map.project(center);
			const targetOffset = new Point(0, -5); // arbitrary point above center
			const target = oldCenter.add(targetOffset);
			const paddingOffset = new Point(0, 15);
			const padding = map.getSize().divideBy(2) // half size
				.add(paddingOffset); // padding more than half the display bounds (replicates issue #7445)
			map.panInside(map.unproject(target), {paddingBottomRight: [0, padding.y], animate: false});
			const offset = map.project(map.getCenter()).subtract(oldCenter); // distance moved during the pan
			const result = paddingOffset.add(targetOffset).subtract(offset);
			expect(result.trunc().equals(new Point(0, 0))).to.be.true;
		});
	});

	describe('#DOM events', () => {
		beforeEach(() => {
			map.setView([0, 0], 0);
		});

		it('handles a click whose target was removed from the DOM by an earlier listener', () => {
			const parent = document.createElement('div');
			const child = document.createElement('div');
			parent.appendChild(child);
			container.appendChild(parent);
			DomEvent.on(child, 'click', () => {
				parent.remove();
			});
			expect(() => {
				UIEventSimulator.fire('click', child);
			}).to.not.throw();
		});

		it('DOM events propagate from polygon to map', () => {
			const spy = sinon.spy();
			map.on('pointermove', spy);
			const layer = new Polygon([[1, 2], [3, 4], [5, 6]]).addTo(map);
			UIEventSimulator.fire('pointermove', layer._path);
			expect(spy.calledOnce).to.be.true;
		});

		it('DOM events propagate from marker to map', () => {
			const spy = sinon.spy();
			map.on('pointermove', spy);
			const layer = new Marker([1, 2]).addTo(map);
			UIEventSimulator.fire('pointermove', layer._icon);
			expect(spy.calledOnce).to.be.true;
		});

		it('reads the Leaflet 1 bubblingMouseEvents option as bubblingPointerEvents', () => {
			const mapSpy = sinon.spy();
			map.on('click', mapSpy);
			const marker = new Marker([1, 2], {bubblingMouseEvents: true}).on('click', () => {}).addTo(map);
			const polygon = new Polygon([[1, 2], [3, 4], [5, 6]], {bubblingMouseEvents: false}).on('click', () => {}).addTo(map);
			UIEventSimulator.fire('click', polygon._path);
			expect(mapSpy.called).to.be.false;
			UIEventSimulator.fire('click', marker._icon);
			expect(mapSpy.calledOnce).to.be.true;
		});

		it('DOM events fired on marker can be cancelled before being caught by the map', () => {
			const mapSpy = sinon.spy();
			const layerSpy = sinon.spy();
			map.on('pointermove', mapSpy);
			const layer = new Marker([1, 2]).addTo(map);
			layer.on('pointermove', DomEvent.stopPropagation).on('pointermove', layerSpy);
			UIEventSimulator.fire('pointermove', layer._icon);
			expect(layerSpy.calledOnce).to.be.true;
			expect(mapSpy.called).not.to.be.true;
		});

		it('DOM events fired on polygon can be cancelled before being caught by the map', () => {
			const mapSpy = sinon.spy();
			const layerSpy = sinon.spy();
			map.on('pointermove', mapSpy);
			const layer = new Polygon([[1, 2], [3, 4], [5, 6]]).addTo(map);
			layer.on('pointermove', DomEvent.stopPropagation).on('pointermove', layerSpy);
			UIEventSimulator.fire('pointermove', layer._path);
			expect(layerSpy.calledOnce).to.be.true;
			expect(mapSpy.called).not.to.be.true;
		});

		it('pointerout is forwarded if fired on the original target', () => {
			const mapSpy = sinon.spy(),
			layerSpy = sinon.spy(),
			otherSpy = sinon.spy();
			const layer = new Polygon([[1, 2], [3, 4], [5, 6]]).addTo(map);
			const other = new Polygon([[10, 20], [30, 40], [50, 60]]).addTo(map);
			map.on('pointerout', mapSpy);
			layer.on('pointerout', layerSpy);
			other.on('pointerout', otherSpy);
			UIEventSimulator.fire('pointerout', layer._path, {relatedTarget: container});
			expect(mapSpy.called).not.to.be.true;
			expect(otherSpy.called).not.to.be.true;
			expect(layerSpy.calledOnce).to.be.true;
		});

		it('pointerout is forwarded when using a DivIcon', () => {
			const icon = new DivIcon({
				html: '<p>this is text in a child element</p>',
				iconSize: [100, 100]
			});
			const mapSpy = sinon.spy(),
			layerSpy = sinon.spy(),
			layer = new Marker([1, 2], {icon}).addTo(map);
			map.on('pointerout', mapSpy);
			layer.on('pointerout', layerSpy);
			UIEventSimulator.fire('pointerout', layer._icon, {relatedTarget: container});
			expect(mapSpy.called).not.to.be.true;
			expect(layerSpy.calledOnce).to.be.true;
		});

		it('pointerout is not forwarded if relatedTarget is a target\'s child', () => {
			const icon = new DivIcon({
				html: '<p>this is text in a child element</p>',
				iconSize: [100, 100]
			});
			const mapSpy = sinon.spy(),
			layerSpy = sinon.spy(),
			layer = new Marker([1, 2], {icon}).addTo(map),
			child = layer._icon.querySelector('p');
			map.on('pointerout', mapSpy);
			layer.on('pointerout', layerSpy);
			UIEventSimulator.fire('pointerout', layer._icon, {relatedTarget: child});
			expect(mapSpy.called).not.to.be.true;
			expect(layerSpy.called).not.to.be.true;
		});

		it('pointerout is not forwarded if fired on target\'s child', () => {
			const icon = new DivIcon({
				html: '<p>this is text in a child element</p>',
				iconSize: [100, 100]
			});
			const mapSpy = sinon.spy(),
			layerSpy = sinon.spy(),
			layer = new Marker([1, 2], {icon}).addTo(map),
			child = layer._icon.querySelector('p');
			map.on('pointerout', mapSpy);
			layer.on('pointerout', layerSpy);
			UIEventSimulator.fire('pointerout', child, {relatedTarget: layer._icon});
			expect(mapSpy.called).not.to.be.true;
			expect(layerSpy.called).not.to.be.true;
		});

		it('pointerout is not forwarded to layers if fired on the map', () => {
			const mapSpy = sinon.spy(),
			layerSpy = sinon.spy(),
			otherSpy = sinon.spy();
			const layer = new Polygon([[1, 2], [3, 4], [5, 6]]).addTo(map);
			const other = new Polygon([[10, 20], [30, 40], [50, 60]]).addTo(map);
			map.on('pointerout', mapSpy);
			layer.on('pointerout', layerSpy);
			other.on('pointerout', otherSpy);
			UIEventSimulator.fire('pointerout', container);
			expect(otherSpy.called).not.to.be.true;
			expect(layerSpy.called).not.to.be.true;
			expect(mapSpy.calledOnce).to.be.true;
		});

		it('preclick is fired before click on marker and map', () => {
			let called = 0;
			const layer = new Marker([1, 2], {bubblingPointerEvents: true}).addTo(map);
			layer.on('preclick', (e) => {
				expect(called++).to.eql(0);
				expect(e.latlng).to.be.ok;
			});
			layer.on('click', (e) => {
				expect(called++).to.eql(2);
				expect(e.latlng).to.be.ok;
			});
			map.on('preclick', (e) => {
				expect(called++).to.eql(1);
				expect(e.latlng).to.be.ok;
			});
			map.on('click', (e) => {
				expect(called++).to.eql(3);
				expect(e.latlng).to.be.ok;
			});
			UIEventSimulator.fire('click', layer._icon);
			expect(called).to.eql(4);
		});

		it('prevents default action of contextmenu if there is any listener', () => {
			removeMapContainer(map, container);
			container = createContainer();
			map = new LeafletMap(container, {
				renderer: new Canvas(),
				center: [0, 0],
				zoom: 0
			});

			container.style.width = container.style.height = '300px';

			map.setView(new LatLng([0, 0]), 12);
			const spy = sinon.spy();
			map.on('contextmenu', (e) => {
				spy(e.originalEvent.defaultPrevented);
			});
			const marker = new CircleMarker([0, 0]).addTo(map);

			UIEventSimulator.fireAt('contextmenu', 0, 0); // first

			UIEventSimulator.fireAt('contextmenu', marker._point.x, marker._point.y); // second  (#5995)

			expect(spy.callCount).to.equal(2);
			expect(spy.firstCall.lastArg).to.be.true;
			expect(spy.secondCall.lastArg).to.be.true;
		});

		it('prints to console.error about removed mouse* events, once per name', () => {
			const errorSpy = sinon.spy(console, 'error');
			map.on('mouseout', () => {});
			map.on('mouseout', () => {});
			new Marker([0, 0]).on('mouseout', () => {});
			expect(errorSpy.calledOnce).to.be.true;
			expect(errorSpy.firstCall.args[0]).to.eq('The event mouseout has been removed in Leaflet 2. Use pointerout instead.');
		});

		it('prints to console.error about the removed keypress event', () => {
			const errorSpy = sinon.spy(console, 'error');
			map.on('keypress', () => {});
			expect(errorSpy.calledOnce).to.be.true;
			expect(errorSpy.firstCall.args[0]).to.eq('The event keypress has been removed in Leaflet 2. Use keydown instead.');
		});
	});

	describe('#getScaleZoom && #getZoomScale', () => {
		it('converts zoom to scale and vice versa and returns the same values', () => {
			const toZoom = 6.25;
			const fromZoom = 8.5;
			const scale = map.getZoomScale(toZoom, fromZoom);
			expect(Math.round(map.getScaleZoom(scale, fromZoom) * 100) / 100).to.eql(toZoom);
		});

		it('converts scale to zoom and returns Infinity if map crs.zoom returns NaN', () => {
			const stub = sinon.stub(map.options.crs, 'zoom');
			stub.returns(NaN);
			const scale = 0.25;
			const fromZoom = 8.5;
			expect(map.getScaleZoom(scale, fromZoom)).to.eql(Infinity);
		});
	});

	describe('#getZoom', () => {
		it('returns undefined if map not initialized', () => {
			expect(map.getZoom()).to.equal(undefined);
		});

		it('returns undefined if map not initialized but layers added', () => {
			map.addLayer(new TileLayer(''));
			expect(map.getZoom()).to.equal(undefined);
		});
	});

	describe('#Geolocation', () => {
		it('doesn\'t throw error if location is found and map is not existing', () => {
			const fn = map._handleGeolocationResponse.bind(map);
			map.remove();
			map = null;
			expect(() => {
				fn({coords: {latitude: 40.415296, longitude: 10.7419264, accuracy: 1129.5646101470752}});
			}).to.not.throw();
		});
		it('doesn\'t throw error if location is not found and map is not existing', () => {
			map._locateOptions = {setView: true};
			const fn = map._handleGeolocationError.bind(map);
			map.remove();
			map = null;
			expect(() => {
				fn({code: 2, message: 'Position unavailable'});
			}).to.not.throw();
		});
		it('leaves out the coordinates the device doesn\'t report from locationfound', () => {
			const spy = sinon.spy();
			map._locateOptions = {};
			map.setView([0, 0], 1).on('locationfound', spy);
			map._handleGeolocationResponse({
				coords: {latitude: 10, longitude: 20, accuracy: 30, altitude: 40, altitudeAccuracy: null, heading: null, speed: 0},
				timestamp: 50
			});

			const e = spy.firstCall.args[0];
			expect(e).to.include({accuracy: 30, altitude: 40, speed: 0, timestamp: 50});
			expect(e).not.to.have.any.keys('altitudeAccuracy', 'heading');
		});
	});

	describe('#distance', () => {
		it('measure distance in meters', () => {
			const LA = new LatLng(34.0485672098387, -118.217781922035);
			const columbus = new LatLng(39.95715687063701, -83.00205705857633);

			expect(map.distance(LA, columbus)).to.be.within(3173910, 3173915);
		});

		it('accurately measure in small distances', () => {
			const p1 = new LatLng(40.160857881285416, -83.00841851162649);
			const p2 = new LatLng(40.16246493902907, -83.008622359483);

			expect(map.distance(p1, p2)).to.be.within(175, 185);
		});

		it('accurately measure in long distances', () => {
			const canada = new LatLng(60.01810635103154, -112.19675246283015);
			const newZeland = new LatLng(-42.36275164460971, 172.39309066597883);

			expect(map.distance(canada, newZeland)).to.be.within(13274700, 13274800);
		});

		it('throw with undefined values', () => {
			expect(() => map.distance(undefined, undefined)).to.throw();
		});

		it('throw with infinity values', () => {
			expect(() => map.distance(Infinity, Infinity)).to.throw();
		});

		it('throw with only 1 lat', () => {
			expect(() => map.distance(20, 50)).to.throw();
		});

		it('return 0 with 2 same latLng', () => {
			const p = new LatLng(20, 50);

			expect(map.distance(p, p)).to.eql(0);
		});
	});

	describe('#containerPointToLayerPoint', () => {
		it('return same point of LayerPoint is 0, 0', () => {
			expect(map.containerPointToLayerPoint(new Point(25, 25))).to.eql(new Point(25, 25));
		});

		it('return point relative to LayerPoint', (done) => {
			map.setView([20, 20], 2);

			map.once('moveend', () => {
				expect(map.containerPointToLayerPoint(new Point(30, 30))).to.eql(new Point(80, 80));
				done();
			});

			map.panBy([50, 50], {animate: false});
		});
	});

	describe('#layerPointToContainerPoint', () => {
		it('return same point of ContainerPoint is 0, 0', () => {
			expect(map.layerPointToContainerPoint(new Point(25, 25))).to.eql(new Point(25, 25));
		});

		it('return point relative to ContainerPoint', (done) => {
			map.setView([20, 20], 2);

			map.once('moveend', () => {
				expect(map.layerPointToContainerPoint(new Point(30, 30))).to.eql(new Point(-20, -20));
				done();
			});

			map.panBy([50, 50], {animate: false});
		});
	});

	describe('_addZoomLimit', () => {
		it('update zoom levels when min zoom is a number in a layer that is added to map', () => {
			map._addZoomLimit(new TileLayer('', {minZoom: 4}));
			expect(map._layersMinZoom).to.equal(4);
		});

		it('update zoom levels when max zoom is a number in a layer that is added to map', () => {
			map._addZoomLimit(new TileLayer('', {maxZoom: 10}));
			expect(map._layersMaxZoom).to.equal(10);
		});

		it('update zoom levels when min zoom is a number in two layers that are added to map', () => {
			map._addZoomLimit(new TileLayer('', {minZoom: 6}));
			map._addZoomLimit(new TileLayer('', {minZoom: 4}));
			expect(map._layersMinZoom).to.equal(4);
		});

		it('update zoom levels when max zoom is a number in two layers that are added to map', () => {
			map._addZoomLimit(new TileLayer('', {maxZoom: 10}));
			map._addZoomLimit(new TileLayer('', {maxZoom: 8}));
			expect(map._layersMaxZoom).to.equal(10);
		});

		it('uses the default minimum zoom when a layer has only a valid maximum', () => {
			map.addLayer(new GridLayer({minZoom: NaN, maxZoom: 12}));
			expect(map.getMinZoom()).to.equal(0);
			expect(map.getMaxZoom()).to.equal(12);
			map.setView([0, 0], 15);
			expect(map.getZoom()).to.equal(12);
		});

		it('keeps the maximum zoom from other layers when one maximum is NaN', () => {
			const layer = new GridLayer({minZoom: 5, maxZoom: NaN});
			map.addLayer(new GridLayer({minZoom: 7, maxZoom: 10}));
			map.addLayer(layer);
			expect(map.getMinZoom()).to.equal(5);
			expect(map.getMaxZoom()).to.equal(10);
			map.setView([0, 0], 15);
			expect(map.getZoom()).to.equal(10);
			map.removeLayer(layer);
			expect(map.getMinZoom()).to.equal(7);
			expect(map.getMaxZoom()).to.equal(10);
		});

		it('zooms out to a layer maximum zoom of 0', () => {
			map.setView([0, 0], 5);
			map.addLayer(new GridLayer({maxZoom: 0}));
			expect(map.getMaxZoom()).to.equal(0);
			expect(map.getZoom()).to.equal(0);
		});

		it('clamps the zoom to the combined limits of a layer group', () => {
			const low = () => new GridLayer({minZoom: 2, maxZoom: 15}),
			high = () => new GridLayer({minZoom: 16, maxZoom: 19});

			map.remove();
			map = new LeafletMap(container, {zoomAnimation: false}).setView([0, 0], 18);
			const lowFirst = new LayerGroup([new LayerGroup([low()]), high()]).addTo(map);
			expect(map.getZoom()).to.equal(18);

			map.removeLayer(lowFirst).setZoom(10);
			const highFirst = new LayerGroup([high(), low()]).addTo(map);
			expect(map.getZoom()).to.equal(10);

			map.removeLayer(highFirst).addLayer(lowFirst).removeLayer(lowFirst);
			expect(map.getZoom()).to.equal(10);

			map.setZoom(1).addLayer(highFirst);
			expect(map.getZoom()).to.equal(2);
		});

		it('clamps the zoom after removing a layer that raised the maximum zoom', () => {
			const high = new GridLayer({maxZoom: 10});

			map.remove();
			map = new LeafletMap(container, {zoomAnimation: false});
			map.addLayer(high).addLayer(new GridLayer({maxZoom: 5})).setView([0, 0], 8);

			expect(() => map.removeLayer(high)).not.to.throw();
			expect(map.hasLayer(high)).to.be.false;
			expect(map.getZoom()).to.equal(5);
		});

		it('clamps the zoom up to 0 after removing the layer that allowed a negative zoom', () => {
			const wide = new GridLayer({minZoom: -3, maxZoom: 5});

			map.remove();
			map = new LeafletMap(container, {crs: SimpleCRS, zoomAnimation: false});
			map.addLayer(wide).setView([0, 0], -2);
			expect(map.getZoom()).to.equal(-2);

			map.addLayer(new GridLayer({minZoom: 0, maxZoom: 5}));
			expect(map.getZoom()).to.equal(-2);

			map.removeLayer(wide);
			expect(map.getMinZoom()).to.equal(0);
			expect(map.getZoom()).to.equal(0);
		});

		it('doesn\'t update zoom levels when min and max zoom are both NaN in a layer that is added to map', () => {
			map._addZoomLimit(new TileLayer('', {minZoom: NaN, maxZoom: NaN}));
			expect(map._layersMinZoom === undefined && map._layersMaxZoom === undefined).to.be.true;
		});
	});

	describe('#containerPointToLatLng', () => {

		it('throws if map is not set before', () => {
			expect(() => {
				map.containerPointToLatLng([10, 10]);
			}).to.throw('Set map center and zoom first.');
		});

		it('returns geographical coordinate for point relative to map container', () => {
			const center = new LatLng(10, 10);
			map.setView(center, 50);
			const p = map.containerPointToLatLng(new Point(200, 200));
			expect(p.lat).to.be.within(10.0000000, 10.0000001);
			expect(p.lng).to.be.within(10.0000000, 10.0000001);
		});
	});


	describe('#latLngToContainerPoint', () => {

		it('throws if map is not set before', () => {
			expect(() => {
				map.latLngToContainerPoint([10, 10]);
			}).to.throw('Set map center and zoom first.');
		});

		it('returns point relative to map container for geographical coordinate', () => {
			const center = new LatLng(10, 10);
			map.setView(center);
			const p = map.latLngToContainerPoint(center);
			expect(p.x).to.be.approximately(200, 0.5);
			expect(p.y).to.be.approximately(200, 0.5);
		});
	});

	describe('#panTo', () => {
		it('pans the map to accurate location', () => {
			const center = new LatLng([50, 30]);
			expect(map.panTo(center)).to.equal(map);
			expect(map.getCenter().distanceTo(center)).to.be.lessThan(5);
		});
	});

	describe('#panInsideBounds', () => {

		it('throws if map is not set before', () => {
			expect(() => {
				map.panInsideBounds([[0, 0], [10, 10]]);
			}).to.throw('Set map center and zoom first.');
		});

		it('throws if passed invalid bounds', () => {
			map.setView([0, 0], 1);
			expect(() => {
				map.panInsideBounds(0, 0);
			}).to.throw();
		});

		it('doesn\'t pan if already in bounds', () => {
			map.setView([0, 0]);
			const bounds = new LatLngBounds([[-1, -1], [1, 1]]);
			const expectedCenter = new LatLng([0, 0]);
			expect(map.panInsideBounds(bounds)).to.equal(map);
			expect(map.getCenter()).to.be.nearLatLng(expectedCenter);
		});

		it('pans to closest view in bounds', () => {
			const bounds = new LatLngBounds([[41.8, -87.6], [40.7, -74]]);
			const expectedCenter = new LatLng([41.59452223189, -74.2738647460]);
			map.setView([50.5, 30.5], 10);
			expect(map.panInsideBounds(bounds)).to.equal(map);
			expect(map.getCenter()).to.be.nearLatLng(expectedCenter);
		});
	});

	describe('#project', () => {
		const tolerance = 1 / 1000000;

		it('returns pixel coordinates relative to the top-left of the CRS extents', () => {
			map.setView([40, -83], 5);
			const x = new LatLng([40, -83]);
			const a = map.project(x, 5);
			expect(a.x).to.be.approximately(2207.288888, tolerance);
			expect(a.y).to.be.approximately(3101.320460, tolerance);
		});

		it('test the other coordinates', () => {
			map.setView([40, 83], 5);
			const x = new LatLng([40, 83]);
			const b = map.project(x, 5);
			expect(b.x).to.be.approximately(5984.7111111, tolerance);
			expect(b.y).to.be.approximately(3101.3204602, tolerance);
		});

		it('test the prev coordinates with different zoom', () => {
			map.setView([40, 83], 5);
			const x = new LatLng([40, 83]);
			const b = map.project(x, 6);
			expect(b.x).to.be.approximately(11969.422222, tolerance);
			expect(b.y).to.be.approximately(6202.640920, tolerance);
		});
	});

	describe('#latLngToLayerPoint', () => {

		it('throws if map is not set before', () => {
			expect(() => {
				map.latLngToLayerPoint([10, 10]);
			}).to.throw('Set map center and zoom first.');
		});

		it('returns the corresponding pixel coordinate relative to the origin pixel', () => {
			const center = new LatLng([10, 10]);
			map.setView(center, 0);
			const p = map.latLngToLayerPoint(center);
			expect(p.x).to.be.approximately(200, 0.5);
			expect(p.y).to.be.approximately(200, 0.5);
		});

		it('keeps subpixel precision', () => {
			map.setView([0, 0], 0);
			const p = map.latLngToLayerPoint([0, 0.5]);
			expect(p.x - map.latLngToLayerPoint([0, 0]).x).to.be.approximately(256 / 720, 1e-9);
		});
	});

	describe('#layerPointToLatLng', () => {

		it('throws if map is not set before', () => {
			expect(() => {
				map.layerPointToLatLng([10, 10]);
			}).to.throw('Set map center and zoom first.');
		});

		it('returns the corresponding geographical coordinate for a pixel coordinate relative to the origin pixel', () => {
			const center = new LatLng(10, 10);
			map.setView(center, 10);
			const point = new Point(200, 200);
			const latlng = map.layerPointToLatLng(point);
			expect(latlng).to.be.nearLatLng([9.9999579356371, 10.000305175781252]);
		});
	});

	describe('#locate', () => {
		let foundSpy;
		let errorSpy;

		let getCurrentPosSpy;
		let watchPosSpy;

		class MockGeolocationCoordinates {
			/* GeolocationCoordinates instances in browsers have these characteristics:
			 * 1. Enumerable instance properties for latitude, longitude, accuracy, etc.;
			 * 2. Which are also getter functions;
			 * 3. Which are all on the prototype, not reachable by Object.keys() on an instance object;
			 * 4. Which are reachable by for…in traversal.
			 *
			 * This mock class mimics those characteristics by establishing getters acting on
			 * private fields; and redefining those public getter properties as also enumerable (non-default behavior).
			 */
			#latitude;
			#longitude;
			#accuracy;

			constructor(coords) {
				this.#latitude = coords.latitude;
				this.#longitude = coords.longitude;
				this.#accuracy = coords.accuracy;
			}

			get latitude() {
				return this.#latitude;
			}

			get longitude() {
				return this.#longitude;
			}

			get accuracy() {
				return this.#accuracy;
			}
		}

		Object.defineProperties(MockGeolocationCoordinates.prototype, {
			latitude: {enumerable: true},
			longitude: {enumerable: true},
			accuracy: {enumerable: true}
		});

		const geolocationStub = {
			geolocation: {
				getCurrentPosition(onSuccess) {
					onSuccess(
						{
							coords: new MockGeolocationCoordinates({latitude: 50, longitude: 50, accuracy: 14}),
							timestamp: 1670000000000
						});

					getCurrentPosSpy();
				},

				watchPosition(onSuccess) {
					onSuccess(
						{
							coords: new MockGeolocationCoordinates({latitude: 25, longitude: 25, accuracy: 14}),
							timestamp: 1660000000000
						});

					watchPosSpy();

					return 25;
				}
			}
		};

		beforeEach(() => {
			foundSpy = sinon.spy();
			errorSpy = sinon.spy();

			getCurrentPosSpy = sinon.spy();
			watchPosSpy = sinon.spy();
		});

		const navigatorDescriptor = Object.getOwnPropertyDescriptor(window, 'navigator');

		afterEach(() => {
			Object.defineProperty(window, 'navigator', navigatorDescriptor);
		});

		it('returns \'Geolocation not found!\' error if geolocation can\'t be found', () => {
			Object.defineProperty(window, 'navigator', {
				value: {},
				configurable: true
			});

			map.on('locationerror', (error) => {
				expect(error.code).to.equal(0);
				expect(error.message).to.eql('Geolocation error: Geolocation not supported..');

				errorSpy();
			});

			map.on('locationfound', foundSpy);

			map.locate({setView: true});

			expect(errorSpy.called).to.be.true;
			expect(foundSpy.called).to.be.false;
		});

		it('honors a maxZoom of zero when setting the view', () => {
			Object.defineProperty(window, 'navigator', {
				value: geolocationStub,
				configurable: true
			});

			map.locate({setView: true, maxZoom: 0});

			expect(map.getZoom()).to.equal(0);
			expect(map.getCenter()).to.be.nearLatLng([50, 50]);
		});

		it('sets map view to geolocation coords', () => {
			Object.defineProperty(window, 'navigator', {
				value: geolocationStub,
				configurable: true
			});

			let expectedBounds;
			const expectedLatLngs = [50, 50];

			map.on('locationfound', (data) => {
				expect(data.latlng).to.be.nearLatLng(expectedLatLngs);
				expect(data.timestamp).to.equal(1670000000000);

				expectedBounds = data.bounds;

				foundSpy();
			});

			map.on('locationerror', errorSpy);

			map.locate({setView: true});

			expect(errorSpy.called).to.be.false;
			expect(foundSpy.called).to.be.true;

			expect(getCurrentPosSpy.called).to.be.true;
			expect(watchPosSpy.called).to.be.false;

			expect(map.getCenter()).to.be.nearLatLng(expectedLatLngs);

			const currentBounds = map.getBounds();
			expect(currentBounds._southWest.distanceTo(expectedBounds._southWest)).to.be.lessThan(8);
			expect(currentBounds._northEast.distanceTo(expectedBounds._northEast)).to.be.lessThan(8);
		});

		it('sets map view to geolocation coords and returns location watch ID when watch is true', () => {
			Object.defineProperty(window, 'navigator', {
				value: geolocationStub,
				configurable: true
			});

			let expectedBounds;
			const expectedLatLngs = [25, 25];

			map.on('locationfound', (data) => {
				expect(data.accuracy).to.equal(14);
				expect(data.latlng).to.be.nearLatLng(expectedLatLngs);
				expect(data.timestamp).to.equal(1660000000000);

				expectedBounds = data.bounds;

				foundSpy();
			});

			map.on('locationerror', errorSpy);

			map.locate({setView: true, watch: true});

			expect(errorSpy.called).to.be.false;
			expect(foundSpy.called).to.be.true;

			expect(getCurrentPosSpy.called).to.be.false;
			expect(watchPosSpy.called).to.be.true;

			expect(map.getCenter()).to.be.nearLatLng(expectedLatLngs);

			const currentBounds = map.getBounds();
			expect(currentBounds._southWest.distanceTo(expectedBounds._southWest)).to.be.lessThan(20);
			expect(currentBounds._northEast.distanceTo(expectedBounds._northEast)).to.be.lessThan(20);

			expect(map._locationWatchId).to.eql(25);
		});

		it('does not set map view by default', () => {
			Object.defineProperty(window, 'navigator', {
				value: geolocationStub,
				configurable: true
			});

			map.on('locationfound', (data) => {
				expect(data.accuracy).to.equal(14);
				expect(data.latlng).to.be.nearLatLng([50, 50]);
				expect(data.timestamp).to.equal(1670000000000);

				foundSpy();
			});

			map.on('locationerror', errorSpy);

			map.locate();

			expect(errorSpy.called).to.be.false;
			expect(foundSpy.called).to.be.true;

			expect(getCurrentPosSpy.called).to.be.true;
			expect(watchPosSpy.called).to.be.false;

			expect(map._loaded).to.be.undefined;
		});
	});

	describe('#pointerEventToLatLng', () => {

		it('throws if map is not set before', () => {
			expect(() => {
				map.pointerEventToLatLng({clientX: 10, clientY: 10});
			}).to.throw('Set map center and zoom first.');
		});

		it('returns geographical coordinate where the event took place.', () => {
			let latlng;
			map.setView([0, 0], 0);
			map.on('click', (e) => {
				latlng = map.pointerEventToLatLng(e.originalEvent);
			});
			UIEventSimulator.fireAt('click', 100, 100);

			const expectedCenter = [80.178713496, -140.625];
			expect(latlng).to.be.nearLatLng(expectedCenter);
		});
	});

	describe('#stopLocate', () => {
		it('clears the watch handler registered with the geolocation API', () => {
			const locationWatchId = 123;
			map._locationWatchId = locationWatchId;
			const clearWatch = sinon.stub(navigator.geolocation, 'clearWatch');

			map.stopLocate();

			expect(clearWatch.calledOnceWith(locationWatchId)).to.equal(true);
		});

		it('resets the setView option to false', () => {
			map._locateOptions = {setView: true};

			map.stopLocate();

			expect(map._locateOptions.setView).to.equal(false);
		});
	});

	describe('#pointerEventToContainerPoint', () => {
		it('returns the pixel coordinate relative to the map container where the event took place', () => {
			const pointerEvent = new PointerEvent('pointerenter', {
				clientX: 1,
				clientY: 2
			});
			const p = map.pointerEventToContainerPoint(pointerEvent);
			expect(p.x).to.be.equal(1);
			expect(p.y).to.be.equal(2);
		});
	});

	describe('#pointerEventToLayerPoint', () => {
		it('converts a pointer event to a layer point', () => {
			const client = {
				x: 50,
				y: 250
			};

			const event = new PointerEvent('pointerenter', {
				clientX: client.x,
				clientY: client.y
			});

			const point = map.pointerEventToLayerPoint(event);
			expect(point.x).equal(client.x);
			expect(point.y).equal(client.y);
		});
	});

	describe('#panBy', () => {
		const offset = new Point(1000, 1000);

		it('throws if map is not set before', () => {
			expect(() => {
				map.panBy(offset);
			}).to.throw('Set map center and zoom first.');
		});

		it('pans the map by given offset', () => {
			const center = new LatLng([0, 0]);
			map.setView(center, 7);
			const offsetCenterPoint = map.options.crs.latLngToPoint(center, 7).add(offset);
			const target = map.options.crs.pointToLatLng(offsetCenterPoint, 7);

			expect(map.panBy(offset, {animate: false})).to.equal(map);
			expect(map.getCenter().distanceTo(target)).to.be.lessThan(5);
			expect(map.getCenter()).to.be.nearLatLng([-10.9196177602, 10.9863281250]);
		});
	});

	describe('originalEvent in view change events', () => {
		const types = 'movestart move moveend zoomstart zoom zoomend';
		let log;

		beforeEach(() => {
			map.setView([0, 0], 5);
			log = [];
			map.on(types, e => log.push([e.type, e.originalEvent]));
		});

		const expectAll = (originalEvent) => {
			expect(log.length).to.be.greaterThan(0);
			for (const [type, ev] of log) {
				expect(ev, type).to.equal(originalEvent);
			}
		};
		const ended = type => new Promise((resolve) => { map.once(type, resolve); });

		it('is unset for programmatic changes', () => {
			map.setView([10, 10], 6, {animate: false});
			expect(log.map(([type]) => type)).to.include.members(['movestart', 'zoomstart', 'zoomend', 'moveend']);
			expectAll(undefined);
		});

		it('is passed through from the originalEvent option of every view method', () => {
			const ev = new Event('custom');
			const calls = [
				() => map.setView([10, 10], 6, {animate: false, originalEvent: ev}),
				() => map.setZoom(4, {animate: false, originalEvent: ev}),
				() => map.zoomIn(1, {animate: false, originalEvent: ev}),
				() => map.setZoomAround([5, 5], 7, {animate: false, originalEvent: ev}),
				() => map.panTo([1, 1], {animate: false, originalEvent: ev}),
				() => map.panBy([10, 10], {animate: false, originalEvent: ev}),
				() => map.panBy([0, 0], {originalEvent: ev}),
				() => map.fitBounds([[0, 0], [20, 20]], {animate: false, originalEvent: ev}),
				() => map.flyTo([3, 3], 5, {animate: false, originalEvent: ev})
			];
			for (const call of calls) {
				log = [];
				call();
				expectAll(ev);
			}
		});

		it('lasts through an animated pan', async () => {
			const ev = new Event('custom');
			const end = ended('moveend');
			map.panBy([100, 0], {duration: 0.05, originalEvent: ev});
			await end;
			expect(log.filter(([type]) => type === 'move').length).to.be.greaterThan(0);
			expectAll(ev);
		});

		it('lasts through an animated zoom', async () => {
			const ev = new Event('custom');
			const end = ended('moveend');
			map.setZoom(6, {originalEvent: ev});
			await end;
			expect(log.map(([type]) => type)).to.include.members(['zoomstart', 'zoomend']);
			expectAll(ev);
		});

		it('lasts through a fly animation', async () => {
			const ev = new Event('custom');
			const end = ended('moveend');
			map.flyTo([5, 5], 6, {duration: 0.05, originalEvent: ev});
			await end;
			expectAll(ev);
		});

		it('is not inherited by a move started in a moveend listener', () => {
			const ev = new Event('custom');
			const nested = [];
			map.once('moveend', () => {
				map.on(types, e => nested.push(e.originalEvent));
				map.setView([20, 20], 3, {animate: false});
			});
			map.setView([10, 10], 6, {animate: false, originalEvent: ev});
			expect(nested.length).to.be.greaterThan(1);
			expect(nested.every(e => e === undefined)).to.be.true;
		});

		it('is set by the zoom control', async () => {
			const end = ended('zoomend');
			UIEventSimulator.fire('click', container.querySelector('.leaflet-control-zoom-in'));
			await end;
			expect(log[0][1].type).to.equal('click');
			expectAll(log[0][1]);
		});
	});

	describe('with reduced motion', () => {
		beforeEach(() => {
			const matchMedia = window.matchMedia.bind(window);
			const reduced = query => (query === '(prefers-reduced-motion: reduce)' ? {matches: true} : matchMedia(query));
			sinon.stub(window, 'matchMedia').callsFake(reduced);
			map.setView([0, 0], 5);
		});

		afterEach(() => {
			window.matchMedia.restore();
		});

		it('keeps zoom and fade animations for user interaction', () => {
			const container2 = createContainer();
			const map2 = new LeafletMap(container2);
			expect(map2._zoomAnimated).to.be.true;
			expect(map2._fadeAnimated).to.be.true;
			removeMapContainer(map2, container2);
		});

		it('animates a pan shorter than half the map size', () => {
			const moveend = sinon.spy();
			map.on('moveend', moveend);
			map.panBy([100, 100]);
			expect(moveend.called).to.be.false;
			expect(map._panAnim._inProgress).to.be.true;
		});

		it('pans instantly further than half the map size', () => {
			const moveend = sinon.spy();
			map.on('moveend', moveend);
			const center = map.getCenter();
			map.panBy([300, 0]);
			expect(moveend.calledOnce).to.be.true;
			expect(map.getCenter().distanceTo(center)).to.be.greaterThan(1000);
		});

		it('still animates a long pan with animate: true', () => {
			const moveend = sinon.spy();
			map.on('moveend', moveend);
			map.panBy([300, 0], {animate: true});
			expect(moveend.called).to.be.false;
			expect(map._panAnim._inProgress).to.be.true;
		});

		it('animates a zoom by one level', () => {
			new GridLayer().addTo(map);
			const zoomend = sinon.spy();
			map.on('zoomend', zoomend);
			map.setZoom(6);
			expect(zoomend.called).to.be.false;
			expect(map._zoomAnimFrame).to.be.ok;
		});

		it('zooms instantly by more than one level', () => {
			new GridLayer().addTo(map);
			const zoomend = sinon.spy();
			map.on('zoomend', zoomend);
			map.setZoom(7);
			expect(zoomend.calledOnce).to.be.true;
			expect(map.getZoom()).to.equal(7);
		});

		it('still animates a zoom by more than one level with animate: true', () => {
			new GridLayer().addTo(map);
			const zoomend = sinon.spy();
			map.on('zoomend', zoomend);
			map.setZoom(7, {animate: true});
			expect(zoomend.called).to.be.false;
			expect(map._zoomAnimFrame).to.be.ok;
		});

		it('flies instantly over a long distance', () => {
			map.flyTo([10, 11], 12);
			expect(map.getCenter()).to.eqlLatLng(new LatLng(10, 11));
			expect(map.getZoom()).to.equal(12);
		});

		it('animates a short flight as a regular zoom', () => {
			new GridLayer().addTo(map);
			const zoomend = sinon.spy();
			map.on('zoomend', zoomend);
			map.flyTo([0.1, 0.1], 6);
			expect(map._flyToFrame).to.not.be.ok;
			expect(zoomend.called).to.be.false;
			expect(map._zoomAnimFrame).to.be.ok;
		});

		it('flies instantly with animate: false', () => {
			new GridLayer().addTo(map);
			const zoomend = sinon.spy();
			map.on('zoomend', zoomend);
			map.flyTo([0.1, 0.1], 6, {animate: false});
			expect(zoomend.calledOnce).to.be.true;
			expect(map.getZoom()).to.equal(6);
		});

		it('keeps popup autoPan', () => {
			const spy = sinon.spy();
			map.on('autopanstart', spy);
			new Popup({keepInView: false}).setLatLng(map.containerPointToLatLng([5, 5])).setContent('popup').openOn(map);
			expect(spy.called).to.be.true;
		});
	});

	describe('#unproject', () => {

		it('returns the latitude and langitude with given point', () => {
			map.setView([0, 0], 6);
			const expectedOutput = new LatLng(82.7432022836318, -175.60546875000003);
			const offset = new Point(200, 1000);
			const output = map.unproject(offset);
			expect(output).to.be.nearLatLng(expectedOutput);
		});

		it('return the latitude and langitude with different zoom and points', () => {
			map.setView([0, 0], 10);
			const expectedOutput = new LatLng(85.03926769025156, -179.98626708984378);
			const offset = new Point(10, 100);
			const output = map.unproject(offset);
			expect(output).to.be.nearLatLng(expectedOutput);

		});
	});

	describe('#flyToBounds', () => {
		it('throws if passed invalid bounds', () => {
			map.setView([0, 0], 1);
			expect(() => {
				map.flyToBounds(0, 0);
			}).to.throw();
		});

		it('flies to requested bounds and corresponding center (low zoom case)', (done) => {

			const bounds = new LatLngBounds([
				[40, 10],
				[10, 40],
			]);
			const expectedCenter = new LatLng([25.9461, 25]);
			map.setView([0, 0], 0, {animate: false});

			map.on('zoomend', () => {
				expect(
					Math.abs(map.getBounds().getEast() - bounds.getEast())
				).to.be.lessThan(2.7);
				expect(
					Math.abs(map.getBounds().getWest() - bounds.getWest())
				).to.be.lessThan(2.7);
				expect(
					Math.abs(map.getBounds().getNorth() - bounds.getNorth())
				).to.be.lessThan(2.7);
				expect(
					Math.abs(map.getBounds().getSouth() - bounds.getSouth())
				).to.be.lessThan(2.7);
				expect(map.getCenter()).to.be.nearLatLng(expectedCenter);
				done();
			});
			map.flyToBounds(bounds, {animate: false});
		});

		it('flies to requested bounds and corresponding center (middle zoom case)', (done) => {

			const bounds = new LatLngBounds([
				[30, 20],
				[20, 30],
			]);
			const expectedCenter = new LatLng([25.102, 25]);
			map.setView([0, 0], 0, {animate: false});

			map.on('zoomend', () => {
				expect(
					Math.abs(map.getBounds().getEast() - bounds.getEast())
				).to.be.lessThan(4);
				expect(
					Math.abs(map.getBounds().getWest() - bounds.getWest())
				).to.be.lessThan(4);
				expect(
					Math.abs(map.getBounds().getNorth() - bounds.getNorth())
				).to.be.lessThan(4);
				expect(
					Math.abs(map.getBounds().getSouth() - bounds.getSouth())
				).to.be.lessThan(4);
				expect(map.getCenter()).to.be.nearLatLng(expectedCenter);
				done();
			});
			map.flyToBounds(bounds, {animate: false});
		});

		it('flies to requested bounds and corresponding center (high zoom case)', (done) => {

			const bounds = new LatLngBounds([
				[13, 12],
				[12, 13],
			]);
			const expectedCenter = new LatLng([12.5004, 12.5]);
			map.setView([0, 0], 0, {animate: false});

			map.on('zoomend', () => {
				expect(
					Math.abs(map.getBounds().getEast() - bounds.getEast())
				).to.be.lessThan(0.05);
				expect(
					Math.abs(map.getBounds().getWest() - bounds.getWest())
				).to.be.lessThan(0.05);
				expect(
					Math.abs(map.getBounds().getNorth() - bounds.getNorth())
				).to.be.lessThan(0.05);
				expect(
					Math.abs(map.getBounds().getSouth() - bounds.getSouth())
				).to.be.lessThan(0.05);
				expect(map.getCenter()).to.be.nearLatLng(expectedCenter);
				done();
			});
			map.flyToBounds(bounds, {animate: false});
		});
	});

	describe('text selection', () => {
		it('makes the map surface unselectable, but not popups and controls', () => {
			map.setView([0, 0], 1).openPopup('popup text', [0, 0]);
			const userSelect = el => getComputedStyle(el).userSelect;

			// only elements with their own rule: Firefox and WebKit report descendants of a `none` element as `auto`
			expect(userSelect(container)).to.equal('none');
			expect(userSelect(container.querySelector('.leaflet-popup-pane'))).to.equal('text');
			expect(userSelect(container.querySelector('.leaflet-control-container'))).to.equal('text');
			expect(userSelect(container.querySelector('.leaflet-control-zoom-in'))).to.equal('none');
		});
	});
});
