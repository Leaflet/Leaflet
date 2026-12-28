import {DomUtil, GridLayer, LatLng, LatLngBounds, LeafletMap, Marker, Point, SimpleCRS} from 'leaflet';
import sinon from 'sinon';
import UIEventSimulator from 'ui-event-simulator';
import {createClock, createContainer, removeMapContainer, Finger} from '../../SpecHelper.js';

describe('DragHandler', () => {
	let container, map;

	beforeEach(() => {
		container = createContainer();
		map = undefined;
	});

	afterEach(() => {
		sinon.restore();
		removeMapContainer(map, container);
	});

	describe('#addHook', () => {
		it('calls the map with dragging enabled', () => {
			map = new LeafletMap(container, {
				dragging: true
			});

			expect(map.dragging.enabled()).to.be.true;
			map.setView([0, 0], 0);
			expect(map.dragging.enabled()).to.be.true;
			expect(map.dragging._draggable.listens('predrag', map.dragging._onPreDragWrap, map.dragging)).to.be.false;
		});

		it('calls the map with dragging and worldCopyJump enabled', () => {
			map = new LeafletMap(container, {
				dragging: true,
				worldCopyJump: true
			});

			expect(map.dragging.enabled()).to.be.true;
			map.setView([0, 0], 0);
			expect(map.dragging.enabled()).to.be.true;
			expect(map.dragging._draggable.listens('predrag', map.dragging._onPreDragWrap, map.dragging)).to.be.true;
		});

		it('calls the map with dragging disabled and worldCopyJump enabled; ' +
			'enables dragging after setting center and zoom', () => {
			map = new LeafletMap(container, {
				dragging: false,
				worldCopyJump: true
			});

			expect(map.dragging.enabled()).to.be.false;
			map.setView([0, 0], 0);
			map.dragging.enable();
			expect(map.dragging.enabled()).to.be.true;
			expect(map.dragging._draggable.listens('predrag', map.dragging._onPreDragWrap, map.dragging)).to.be.true;
		});
	});

	class MyMap extends LeafletMap {
		_getPosition() {
			return DomUtil.getPosition(this.dragging._draggable._element);
		}
		getOffset() {
			return this._getPosition().subtract(this._initialPos);
		}
	}
	MyMap.addInitHook('on', 'load', function () {
		this._initialPos = this._getPosition();
	});

	describe('pointer events', () => {
		it('change the center of the map', async () => {
			map = new MyMap(container, {
				dragging: true,
				inertia: false
			});
			map.setView([0, 0], 1);

			const start = new Point(200, 200);
			const offset = new Point(256, 32);
			const finish = start.add(offset);


			await new Finger().moveTo(start.x, start.y)
				.down().moveBy(5, 0).moveTo(finish.x, finish.y).up();

			expect(map.getOffset()).to.eql(offset);
			expect(map.getZoom()).to.equal(1);
			expect(map.getCenter()).to.be.nearLatLng([21.943045533, -180]);
		});

		it('doesn\'t drag the map before it has a view', async () => {
			map = new LeafletMap(container, {zoom: 1, inertia: false});
			const spy = sinon.spy();
			map.on('dragstart drag dragend', spy);

			await new Finger().moveTo(200, 200).down().moveBy(5, 0).moveBy(100, 0).up();

			expect(spy.called).to.be.false;
			expect(DomUtil.getPosition(map.getPane('mapPane'))).to.eql(new Point(0, 0));

			map.setView([0, 0]);
			await new Finger().moveTo(200, 200).down().moveBy(5, 0).moveBy(100, 0).up();

			expect(spy.called).to.be.true;
			expect(map.getCenter().lng).to.be.lessThan(0);
		});

		it('pans on Shift-drag only when box zoom is disabled', async () => {
			map = new LeafletMap(container, {inertia: false}).setView([0, 0], 1);
			const spy = sinon.spy();
			map.on('dragstart', spy);
			const shift = {shiftKey: true};
			const shiftDrag = () => new Finger().moveTo(200, 200).down(shift).moveBy(50, 50, shift).up(shift);

			map.boxZoom.disable();
			await shiftDrag();
			expect(spy.calledOnce).to.be.true;

			map.boxZoom.enable();
			await shiftDrag();
			expect(spy.calledOnce).to.be.true;
		});

		describe('with fractional pointer coordinates', () => {
			const dprDescriptor = Object.getOwnPropertyDescriptor(window, 'devicePixelRatio');

			afterEach(() => {
				if (dprDescriptor) {
					Object.defineProperty(window, 'devicePixelRatio', dprDescriptor);
				} else {
					delete window.devicePixelRatio;
				}
			});

			async function dragPositions(dpr, check) {
				Object.defineProperty(window, 'devicePixelRatio', {value: dpr, configurable: true});

				map = new LeafletMap(container, {
					dragging: true,
					inertia: false
				});
				map.setView([0, 0], 1);

				const positions = [];
				map.on('drag', () => positions.push(DomUtil.getPosition(map.getPane('mapPane'))));

				await new Finger().moveTo(200.3, 200.6).down().moveBy(5.4, 0.2).moveBy(100.3, 30.7).up();

				expect(positions.length).to.be.greaterThan(0);
				check(positions);
			}

			it('keeps the map pane at whole pixels', async () => {
				await dragPositions(1, (positions) => {
					for (const pos of positions) {
						expect(pos).to.eql(pos.round());
					}
				});
			});

			it('keeps the map pane at device pixels on a high-DPI screen', async () => {
				await dragPositions(2, (positions) => {
					for (const pos of positions) {
						expect(pos).to.eql(pos.multiplyBy(2).round().divideBy(2));
					}
					expect(positions.some(pos => !pos.equals(pos.round()))).to.be.true;
				});
			});
		});

		describe('in CSS scaled container', () => {
			const scale = new Point(2, 1.5);

			beforeEach(() => {
				container.style.transformOrigin = 'top left';
				container.style.transform = `scale(${scale.x}, ${scale.y})`;
			});

			it('change the center of the map, compensating for CSS scale', async () => {
				map = new MyMap(container, {
					dragging: true,
					inertia: false
				});
				map.setView([0, 0], 1);

				const start = new Point(200, 200);
				const offset = new Point(56, 32);
				const finish = start.add(offset);


				const startScaled = start.scaleBy(scale);
				const finishScaled = finish.scaleBy(scale);
				await new Finger().moveTo(startScaled.x, startScaled.y)
					.down().moveBy(5, 0).moveTo(finishScaled.x, finishScaled.y).up();

				expect(map.getOffset()).to.eql(offset);
				expect(map.getZoom()).to.equal(1);
				expect(map.getCenter()).to.be.nearLatLng([21.943045533, -39.375]);
			});
		});

		it('does not change the center of the map when pointer is moved less than the drag threshold', async () => {
			map = new LeafletMap(container, {
				dragging: true,
				inertia: false
			});

			const originalCenter = new LatLng(0, 0);
			map.setView(originalCenter.clone(), 1);

			const spy = sinon.spy();
			map.on('drag', spy);


			// We move 2 pixels to stay below the default 3-pixel threshold of
			// Draggable. This should result in a click and not a drag.
			await new Finger().moveTo(200, 200)
				.down().moveBy(1, 0).moveBy(1, 0).up();

			expect(map.getZoom()).to.equal(1);
			// Expect center point to be the same as before the click
			expect(map.getCenter()).to.eql(originalCenter);
			expect(spy.callCount).to.eql(0); // No drag event should have been fired.
		});

		it('does not trigger preclick nor click', async () => {
			map = new LeafletMap(container, {
				dragging: true,
				inertia: false
			});
			map.setView([0, 0], 1);
			const clickSpy = sinon.spy();
			const preclickSpy = sinon.spy();
			const dragSpy = sinon.spy();
			map.on('click', clickSpy);
			map.on('preclick', preclickSpy);
			map.on('drag', dragSpy);


			await new Finger().moveTo(200, 200)
				.down().moveBy(5, 0).moveTo(456, 232).up();

			// A real user scenario would trigger a click on pointerup.
			// We want to be sure we are cancelling it after a drag.
			UIEventSimulator.fire('click', container, {detail: 1});
			expect(dragSpy.called).to.be.true;
			expect(clickSpy.called).to.be.false;
			expect(preclickSpy.called).to.be.false;
		});

		it('does not trigger click after a pinch (#10629)', async () => {
			map = new LeafletMap(container, {zoomAnimation: false});
			map.setView([0, 0], 1);
			const clickSpy = sinon.spy();
			map.on('click', clickSpy);

			await Promise.all([
				new Finger('touch').moveTo(200, 200).down().moveBy(-50, 0).up(),
				new Finger('touch').moveTo(250, 200).down().moveBy(50, 0).up()
			]);

			// iOS Safari sometimes fires a click after a pinch
			UIEventSimulator.fire('click', container, {detail: 1});
			expect(clickSpy.called).to.be.false;
		});

		it('does not trigger click after a pinch when dragging is disabled', async () => {
			map = new LeafletMap(container, {zoomAnimation: false, dragging: false});
			map.setView([0, 0], 1);
			const clickSpy = sinon.spy();
			map.on('click', clickSpy);

			await Promise.all([
				new Finger('touch').moveTo(200, 200).down().moveBy(-50, 0).up(),
				new Finger('touch').moveTo(250, 200).down().moveBy(50, 0).up()
			]);

			UIEventSimulator.fire('click', container, {detail: 1});
			expect(map.getZoom()).to.be.above(1);
			expect(clickSpy.called).to.be.false;

			// a plain tap after the pinch still clicks
			await new Finger('touch').moveTo(200, 200).down().up();
			expect(clickSpy.calledOnce).to.be.true;
		});

		it('does not open a marker popup after a pinch that starts on it when dragging is disabled', async () => {
			map = new LeafletMap(container, {zoomAnimation: false, dragging: false});
			map.setView([0, 0], 1);
			const marker = new Marker(map.containerPointToLatLng([200, 200])).addTo(map).bindPopup('Shop');

			await Promise.all([
				new Finger('touch').moveTo(200, 195).down().moveBy(-50, 0).up(),
				new Finger('touch').moveTo(250, 195).down().moveBy(50, 0).up()
			]);

			UIEventSimulator.fire('click', marker.getElement(), {detail: 1});
			expect(marker.isPopupOpen()).to.be.false;

			// a plain tap on the marker after the pinch still opens it
			const {x, y, width, height} = marker.getElement().getBoundingClientRect();
			await new Finger('touch').moveTo(x + width / 2, y + height / 2).down().up();
			expect(marker.isPopupOpen()).to.be.true;
		});

		it('does not trigger preclick nor click when dragging on top of a static marker', async () => {
			container.style.width = container.style.height = '600px';
			map = new LeafletMap(container, {
				dragging: true,
				inertia: false
			});
			map.setView([0, 0], 1);
			const marker = new Marker(map.getCenter()).addTo(map);
			const clickSpy = sinon.spy();
			const preclickSpy = sinon.spy();
			const markerDragSpy = sinon.spy();
			const mapDragSpy = sinon.spy();
			map.on('click', clickSpy);
			map.on('preclick', preclickSpy);
			map.on('drag', mapDragSpy);
			marker.on('click', clickSpy);
			marker.on('preclick', preclickSpy);
			marker.on('drag', markerDragSpy);


			// We move 5 pixels first to overcome the 3-pixel threshold of
			// Draggable.
			await new Finger().moveTo(300, 280)
				.down().moveBy(5, 0).moveBy(20, 20).up();

			// A real user scenario would trigger a click on pointerup.
			// We want to be sure we are cancelling it after a drag.
			UIEventSimulator.fire('click', container, {detail: 1});
			expect(mapDragSpy.called).to.be.true;
			expect(markerDragSpy.called).to.be.false;
			expect(clickSpy.called).to.be.false;
			expect(preclickSpy.called).to.be.false;
		});

		it('triggers click on Enter on a static marker after dragging', async () => {
			container.style.width = container.style.height = '600px';
			map = new LeafletMap(container, {
				dragging: true,
				inertia: false
			});
			map.setView([0, 0], 1);
			const marker = new Marker(map.getCenter()).addTo(map);
			const clickSpy = sinon.spy();
			marker.on('click', clickSpy);

			await new Finger().moveTo(100, 100)
				.down().moveBy(5, 0).moveBy(20, 20).up();

			marker._icon.dispatchEvent(new KeyboardEvent('keydown', {key: 'Enter', bubbles: true}));
			expect(map.dragging.moved()).to.be.true;
			expect(clickSpy.calledOnce).to.be.true;
		});

		it('does not trigger preclick nor click when dragging a marker', async () => {
			container.style.width = container.style.height = '600px';
			map = new LeafletMap(container, {
				dragging: true,
				inertia: false
			});
			map.setView([0, 0], 1);
			const marker = new Marker(map.getCenter(), {draggable: true}).addTo(map);
			const clickSpy = sinon.spy();
			const preclickSpy = sinon.spy();
			const markerDragSpy = sinon.spy();
			const mapDragSpy = sinon.spy();
			map.on('click', clickSpy);
			map.on('preclick', preclickSpy);
			map.on('drag', mapDragSpy);
			marker.on('click', clickSpy);
			marker.on('preclick', preclickSpy);
			marker.on('drag', markerDragSpy);


			// We move 5 pixels first to overcome the 3-pixel threshold of
			// Draggable.
			await new Finger().moveTo(300, 280)
				.down().moveBy(5, 0).moveBy(50, 50).up();

			// A real user scenario would trigger a click on pointerup.
			// We want to be sure we are cancelling it after a drag.
			UIEventSimulator.fire('click', marker._icon, {detail: 1});
			expect(markerDragSpy.called).to.be.true;
			expect(mapDragSpy.called).to.be.false;
			expect(clickSpy.called).to.be.false;
			expect(preclickSpy.called).to.be.false;
		});

		it('follows the pointer back to the start point within the drag threshold', async () => {
			map = new LeafletMap(container, {
				dragging: true,
				inertia: false
			});
			map.setView([0, 0], 1);

			const startPos = map._getMapPanePos();
			const finger = new Finger();

			await finger.moveTo(200, 200).down().moveBy(40, 20);
			expect(map._getMapPanePos().subtract(startPos)).to.be.near(new Point(40, 20));

			await finger.moveBy(-39, -20);
			expect(map._getMapPanePos().subtract(startPos)).to.be.near(new Point(1, 0));

			await finger.moveBy(-1, 0).up();
			expect(map._getMapPanePos()).to.be.near(startPos);
		});

		it('does not start inertia after the map is removed between pointerup and the next frame', () => {
			map = new LeafletMap(container, {inertia: true}).setView([0, 0], 5);
			const clock = sinon.useFakeTimers({toFake: ['Date', 'requestAnimationFrame', 'cancelAnimationFrame']});
			const finger = new Finger();
			finger.dispatch('down', 200, 200);
			finger.dispatch('move', 220, 200);
			clock.tick(16);
			finger.dispatch('move', 240, 200);
			const events = [];
			map.on('dragend unload move moveend', e => events.push(e.type));
			finger.dispatch('up', 240, 200);
			map.remove();
			map = null;
			clock.tick(1000);
			expect(events).to.eql(['dragend', 'unload']);
		});

		it('lets a flyTo finish if the map is clicked without dragging', () => {
			map = new LeafletMap(container).setView([0, 0], 2);
			const clock = sinon.useFakeTimers({toFake: ['Date', 'requestAnimationFrame', 'cancelAnimationFrame']});
			const events = [];
			map.on('zoomend moveend click', e => events.push(e.type));
			map.flyTo([10, 10], 5, {animate: true, duration: 1});
			clock.tick(500);
			expect(map.getZoom()).to.be.below(5);

			const finger = new Finger();
			finger.dispatch('down', 200, 200);
			finger.dispatch('up', 200, 200);
			clock.tick(1000);

			expect(events).to.eql(['click', 'zoomend', 'moveend']);
			expect(map.getZoom()).to.equal(5);
			expect(map.getCenter()).to.be.nearLatLng([10, 10]);
		});

		// #10376: pointerdown during inertia captured a stale pane position;
		// after inertia finished, the first move jumped back to that press point.
		it('does not jump when dragging after pointerdown during inertia panning', async () => {
			map = new MyMap(container, {
				dragging: true,
				inertia: true
			});
			map.setView([0, 0], 1);

			const finger = new Finger();
			const start = new Point(200, 200);
			const drag = new Point(40, 0);
			await finger.moveTo(start.x, start.y);

			// Same animation path as DragHandler inertia (`panBy` after dragend). The press stops it, so a long
			// duration costs nothing, and keeps it running until the press on slow CI runners.
			map.panBy([200, 0], {
				duration: 5,
				easeLinearity: 0.2,
				noMoveStart: true,
				animate: true
			});

			// Check at press time rather than after a frame, which can outlast the whole animation on slow CI runners.
			let inProgressOnDown;
			map.once('pointerdown', () => { inProgressOnDown = map._panAnim?._inProgress; });

			const inertiaEnded = new Promise((resolve) => {
				map.once('moveend', resolve);
			});

			// Press and hold without moving while inertia is still running.
			await finger.down();
			expect(inProgressOnDown).to.be.true;

			await inertiaEnded;

			const posBeforeMove = map._getPosition().clone();

			await finger.moveBy(drag.x, drag.y);

			// Place under the cursor should follow the pointer, not jump
			// back to the pane position captured at pointerdown.
			expect(map._getPosition().subtract(posBeforeMove)).to.be.near(drag);
		});

		it('drags the map when pressed during a zoom animation, without a click', async () => {
			map = new LeafletMap(container, {
				dragging: true,
				inertia: false
			});
			map.setView([0, 0], 1);
			new GridLayer().addTo(map);

			const clickSpy = sinon.spy();
			map.on('click', clickSpy);

			// the zoom ends on a faked timer rather than a real transition, which can end mid-drag on a slow runner
			const clock = createClock();
			try {
				await new Promise((resolve) => {
					map.once('zoomanim', resolve);
					map.setZoom(2);
				});
				expect(map._animatingZoom).to.be.true;

				const rect = container.getBoundingClientRect(),
				latLng = map.containerPointToLatLng([200 - rect.left, 200 - rect.top]);

				const finger = new Finger();
				await finger.moveTo(200, 200).down().moveBy(5, 0);
				expect(map._animatingZoom).to.be.true;
				clock.tick(1000);
				expect(map._animatingZoom).to.be.false;
				await finger.moveTo(300, 240).up();
				UIEventSimulator.fire('click', container, {detail: 1});

				expect(map.getZoom()).to.equal(2);
				expect(map.latLngToContainerPoint(latLng)).to.be.near([300 - rect.left, 240 - rect.top]);
				expect(clickSpy.called).to.be.false;
			} finally {
				clock.restore();
			}
		});

		it('does not change the center of the map when drag is disabled on click', async () => {
			map = new LeafletMap(container, {
				dragging: true,
				inertia: false
			});
			const originalCenter = new LatLng(0, 0);
			map.setView(originalCenter.clone(), 1);

			map.on('pointerdown', () => {
				map.dragging.disable();
			});
			const spy = sinon.spy();
			map.on('drag', spy);


			// We move 5 pixels first to overcome the 3-pixel threshold of
			// Draggable.
			await new Finger().moveTo(200, 200)
				.down().moveBy(5, 0).moveBy(256, 32).up();

			expect(map.getZoom()).to.equal(1);
			// Expect center point to be the same as before the click
			expect(map.getCenter()).to.eql(originalCenter);
			expect(spy.callCount).to.eql(0); // No drag event should have been fired.
		});
	});

	describe('touch events', () => {
		it('change the center of the map', async () => {
			map = new MyMap(container, {
				dragging: true,
				inertia: false
			});
			map.setView([0, 0], 1);

			const start = new Point(200, 200);
			const offset = new Point(256, 32);
			const finish = start.add(offset);


			await new Finger('touch').moveTo(start.x, start.y)
				.down().moveBy(5, 0).moveTo(finish.x, finish.y).up();

			expect(map.getOffset()).to.eql(offset);
			expect(map.getZoom()).to.equal(1);
			expect(map.getCenter()).to.be.nearLatLng([21.943045533, -180]);
		});

		it('does not change the center of the map when finger is moved less than the drag threshold', async () => {
			map = new LeafletMap(container, {
				dragging: true,
				inertia: false
			});

			const originalCenter = new LatLng(0, 0);
			map.setView(originalCenter, 1);

			const spy = sinon.spy();
			map.on('drag', spy);


			// We move 2 pixels to stay below the default 3-pixel threshold of
			// Draggable. This should result in a click and not a drag.
			await new Finger('touch').moveTo(200, 200)
				.down().moveBy(1, 0).moveBy(1, 0).up();

			expect(map.getZoom()).to.equal(1);
			// Expect center point to be the same as before the click
			expect(map.getCenter().equals(originalCenter)).to.be.true; // small margin of error allowed
			expect(spy.callCount).to.eql(0); // No drag event should have been fired.
		});

		it('reset itself after pointerup', async () => {
			map = new LeafletMap(container, {
				dragging: true,
				inertia: false,
				zoomAnimation: false	// If true, the test has to wait extra 250msec
			});
			map.setView([0, 0], 1);

			// Change default events order to make the tap coming before the pinchZoom.
			// See #4315
			map.dragging.disable();
			map.dragging.enable();

			let center, zoom;
			function savePos() {
				center = map.getCenter();
				zoom = map.getZoom();
			}

			savePos();
			await Promise.all([
				new Finger('touch').moveTo(275, 300).down().moveBy(-200, 0).up(),
				// This finger should touch the map after the other one.
				new Finger('touch').moveTo(325, 300).down().moveBy(210, 0).up()
			]);
			expect(map.getCenter()).not.to.eql(center);
			expect(map.getZoom()).not.to.eql(zoom);

			savePos();
			await new Finger('touch').moveTo(220, 220).moveBy(200, 0);
			expect(map.getCenter()).to.eql(center);
			expect(map.getZoom()).to.eql(zoom);
		});
	});

	describe('maxBoundsViscosity', () => {
		it('keeps the viewport inside solid bounds during a drag', async () => {
			map = new LeafletMap(container, {
				crs: SimpleCRS, maxBounds: [[-150, -150], [150, 150]], maxBoundsViscosity: 1, inertia: false
			}).setView([0, 0], 1);

			// A 600px square in a 400px viewport leaves 100px to drag in each direction.
			let center;
			map.once('dragend', () => { center = map.getCenter(); });
			await new Finger().moveTo(200, 200).down().moveBy(150, -150).up();
			expect(center).to.be.nearLatLng([-50, -50]);
		});

		it('limits the drag by all four corners when the projection rotates the axes (#7650)', () => {
			// SimpleCRS with the axes rotated by 30°
			const cos = Math.cos(Math.PI / 6), sin = Math.sin(Math.PI / 6);
			class RotatedCRS extends SimpleCRS {
				static projection = {
					project: ll => new Point(cos * ll.lng - sin * ll.lat, sin * ll.lng + cos * ll.lat),
					unproject: p => new LatLng(cos * p.y - sin * p.x, cos * p.x + sin * p.y)
				};
			}
			const bounds = new LatLngBounds([0, 0], [10, 2]);
			map = new LeafletMap(container, {crs: RotatedCRS, maxBounds: bounds, maxBoundsViscosity: 1});
			map.setView([5, 1], 7);

			map.dragging._onDragStart();
			// The top and bottom extremes come from the north-east and south-west corners.
			const project = ll => map.latLngToContainerPoint(ll);
			const {min, max} = map.dragging._offsetLimit;
			expect(max.x).to.equal(-project(bounds.getNorthWest()).x);
			expect(max.y).to.equal(-project(bounds.getNorthEast()).y);
			expect(min.x).to.equal(map.getSize().x - project(bounds.getSouthEast()).x);
			expect(min.y).to.equal(map.getSize().y - project(bounds.getSouthWest()).y);
		});
	});

	describe('inertia', () => {
		let panBy;

		beforeEach(() => {
			map = new LeafletMap(container).setView([0, 0], 5);
			panBy = sinon.stub(map, 'panBy');
		});

		// simulates a drag that ends moving horizontally at the given speed in px/s
		async function fling(speed) {
			const handler = map.dragging,
			now = Date.now();
			handler._positions = [new Point(0, 0), new Point(speed / 50, 0)];
			handler._times = [now - 20, now];
			handler._lastPos = handler._positions[1];
			handler._lastTime = now;
			handler._onDragEnd({});
			await new Promise((resolve) => { requestAnimationFrame(resolve); });
			return panBy.lastCall.args;
		}

		it('limits the coast with the default inertiaMaxSpeed', async () => {
			const [offset, options] = await fling(10000);
			expect(offset.x).to.equal(-1441);
			expect(options.duration).to.be.closeTo(2.06, 0.01);
		});

		describe('with reduced motion', () => {
			beforeEach(() => {
				const matchMedia = window.matchMedia.bind(window);
				const reduced = query => (query === '(prefers-reduced-motion: reduce)' ? {matches: true} : matchMedia(query));
				sinon.stub(window, 'matchMedia').callsFake(reduced);
			});

			it('shortens the coast to half the map size with the same deceleration', async () => {
				const [offset, options] = await fling(10000);
				expect(offset.x).to.equal(-200);
				expect(options.duration).to.be.closeTo(2.06 * Math.sqrt(200 / 1441), 0.01);
			});

			it('keeps a short coast unchanged', async () => {
				const [offset, options] = await fling(1000);
				expect(offset.x).to.equal(-29);
				expect(options.duration).to.be.closeTo(0.29, 0.01);
			});
		});
	});

	describe('originalEvent in view change events', () => {
		[false, true].forEach((inertia) => {
			it(`is the pointer event for every event of a drag (inertia: ${inertia})`, async () => {
				map = new LeafletMap(container, {dragging: true, inertia, inertiaDeceleration: 100000});
				map.setView([0, 0], 1);

				const log = [];
				map.on('movestart move moveend zoomstart zoom zoomend', e => log.push(e.originalEvent));
				const panBy = sinon.spy(map, 'panBy');
				const moveend = new Promise((resolve) => { map.once('moveend', resolve); });

				// a stalled CI runner can push all but the last drag position out of the 50ms inertia window, so make
				// time advance per call instead of per wall clock; it still moves forward for the inertia animation
				let now = Date.now();
				sinon.stub(Date, 'now').callsFake(() => (now += 5));

				const finger = new Finger();
				await finger.moveTo(200, 200).down().moveBy(20, 0).moveBy(60, 0);
				finger.dispatch('move', 360, 200);
				finger.dispatch('up', 360, 200);
				await moveend;

				expect(panBy.called).to.equal(inertia);
				expect(log.length).to.be.greaterThan(2);
				for (const ev of log) {
					expect(ev).to.be.an.instanceof(PointerEvent);
				}
			});
		});
	});
});
