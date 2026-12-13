import {LeafletMap} from 'leaflet';
import sinon from 'sinon';
import UIEventSimulator from 'ui-event-simulator';
import {createContainer, removeMapContainer, Finger} from '../../SpecHelper.js';

describe('BoxZoomHandler', () => {
	let container, map;
	const shift = {shiftKey: true};
	let finger;

	beforeEach(() => {
		container = createContainer();
		map = new LeafletMap(container, {
			center: [0, 0],
			zoom: 3,
			zoomAnimation: false
		});
		finger = new Finger();
	});

	afterEach(() => {
		sinon.restore();
		removeMapContainer(map, container);
	});


	it('cancel boxZoom by pressing ESC and re-enable click event on the map', async () => {
		let clickSpy = sinon.spy();
		map.once('click', clickSpy);

		await finger.moveTo(100, 100).down().up();

		// check if click event on the map is fired
		expect(clickSpy.calledOnce).to.be.true;


		// fire pointerdown event with shiftKey = true, to start drawing the boxZoom
		finger.moveTo(100, 100).down(shift);

		// fire pointermove event with shiftKey = true, to draw the boxZoom
		finger.moveBy(100, 100, shift);

		const boxStartSpy = sinon.spy();
		map.once('boxzoomstart', boxStartSpy);
		const boxEndSpy = sinon.spy();
		map.once('boxzoomend', boxEndSpy);

		await finger;

		expect(boxStartSpy.calledOnce).to.be.true;
		expect(boxEndSpy.called).to.be.false;
		expect(map.getContainer().classList.contains('leaflet-crosshair')).to.be.true;
		expect(map.getContainer().querySelectorAll('.leaflet-zoom-box').length).to.equal(1);

		// fire keydown event ESC to cancel boxZoom
		UIEventSimulator.fire('keydown', document, {
			code: 'Escape'
		});

		expect(map.getContainer().classList.contains('leaflet-crosshair')).to.be.false;
		expect(map.getContainer().querySelectorAll('.leaflet-zoom-box').length).to.equal(0);

		await finger.up();

		// check if click event on the map is fired
		finger.down().up();

		clickSpy = sinon.spy();
		map.once('click', clickSpy);

		await finger;
		expect(clickSpy.calledOnce).to.be.true;
		expect(boxEndSpy.called).to.be.false;
	});

	it('zooms from level 3 to level 5', async () => {
		expect(map.getZoom()).to.eql(3);
		const boxStartSpy = sinon.spy();
		const boxEndSpy = sinon.spy();
		const zoomSpy = sinon.spy();
		map.on('boxzoomstart', boxStartSpy);
		map.on('boxzoomend', boxEndSpy);
		map.on('zoom', zoomSpy);

		// fire pointerdown event with shiftKey = true, to start drawing the boxZoom
		finger.moveTo(100, 100).down(shift);

		// fire pointermove event with shiftKey = true, to draw the boxZoom
		// fire pointerup event with shiftKey = true, to finish drawing the boxZoom
		finger.moveBy(100, 100, shift).up();

		await finger;

		expect(boxStartSpy.called).to.be.true;
		expect(boxEndSpy.called).to.be.true;
		expect(zoomSpy.called).to.be.true;

		expect(map.getZoom()).to.eql(5);
	});

	it('prevents the default action of the shift-press instead of disabling selection on the page', async () => {
		const prevented = [];
		container.addEventListener('pointerdown', e => prevented.push(e.defaultPrevented));

		finger.moveTo(100, 100).down(shift);
		await finger.moveBy(100, 100, shift);

		expect(document.documentElement.style.userSelect).to.equal('');

		finger.up();
		await finger.moveTo(100, 100).down().up();

		expect(prevented).to.eql([true, false]);
	});

	it('ignores a shift-drag before the map has a view', async () => {
		map.remove();
		map = new LeafletMap(container, {zoom: 3, zoomAnimation: false});
		const boxStartSpy = sinon.spy();
		const boxEndSpy = sinon.spy();
		map.on('boxzoomstart', boxStartSpy);
		map.on('boxzoomend', boxEndSpy);
		const prevented = [];
		container.addEventListener('pointerdown', e => prevented.push(e.defaultPrevented));

		finger.moveTo(100, 100).down(shift);
		await finger.moveBy(100, 100, shift).up();

		expect(prevented).to.eql([false]);
		expect(boxStartSpy.called).to.be.false;
		expect(boxEndSpy.called).to.be.false;
		expect(container.querySelectorAll('.leaflet-zoom-box').length).to.equal(0);

		map.setView([0, 0]);
		finger.moveTo(100, 100).down(shift);
		await finger.moveBy(100, 100, shift).up();

		expect(boxEndSpy.calledOnce).to.be.true;
		expect(map.getZoom()).to.eql(5);
	});

	it('doesn\'t start box zoom if shift key is not pressed', async () => {
		expect(map.getZoom()).to.eql(3);
		const zoomSpy = sinon.spy();
		map.on('boxzoomstart', zoomSpy);

		finger.moveTo(100, 100).down();
		finger.moveBy(100, 100).up();

		await finger;

		expect(zoomSpy.called).to.be.false;
		expect(map.getZoom()).to.eql(3);
	});

	it('finishes box zoom when the mouse is released outside the map', async () => {
		const boxEndSpy = sinon.spy();
		map.on('boxzoomend', boxEndSpy);
		finger.moveTo(100, 100).down(shift);
		await finger.moveBy(100, 100, shift);
		expect(container.querySelector('.leaflet-zoom-box')).not.to.be.null;

		const release = {
			button: 0,
			clientX: container.getBoundingClientRect().right + 10,
			clientY: 200
		};

		try {
			UIEventSimulator.fire('pointerup', document.body, {...release, pointerId: finger.id + 1});
			expect(boxEndSpy.called).to.be.false;
			UIEventSimulator.fire('pointerup', document.body, {...release, pointerId: finger.id});
			expect(container.querySelector('.leaflet-zoom-box')).to.be.null;
			expect(boxEndSpy.calledOnce).to.be.true;
		} finally {
			await finger.up();
		}
	});

	it('cleans up the box when the pointer is cancelled', async () => {
		const boxEndSpy = sinon.spy();
		map.on('boxzoomend', boxEndSpy);
		finger.moveTo(100, 100).down(shift);
		await finger.moveBy(100, 100, shift);

		try {
			UIEventSimulator.fire('pointercancel', document.body, {pointerId: finger.id});
			expect(container.querySelector('.leaflet-zoom-box')).to.be.null;
			expect(container.classList.contains('leaflet-crosshair')).to.be.false;
			expect(boxEndSpy.called).to.be.false;
			expect(map.boxZoom.moved()).to.be.false;
		} finally {
			await finger.up();
		}
	});

	it('cancels the deferred reset on the next pointerdown', async () => {
		const clearSpy = sinon.spy(window, 'clearTimeout');

		const clientX = 100;
		const clientY = 100;

		// fire pointerdown event with shiftKey = true, to start drawing the boxZoom
		finger.moveTo(100, 100).down(shift);

		// fire pointermove event with shiftKey = true, to draw the boxZoom
		await finger.moveBy(100, 100, shift);

		// manually fire pointerup event with shiftKey = true and zero async delay,
		// to finish drawing the boxZoom
		// Triggers scheduling a deferredResetState
		UIEventSimulator.fire('pointerup', map._container, {
			pointerId: finger.id,
			shiftKey: true,
			clientX,
			clientY,
		});

		const resetTimeout = map.boxZoom._resetStateTimeout;

		// firing a pointerdown with zero delay cancels the deferred reset
		UIEventSimulator.fire('pointerdown', map._container, {
			pointerId: finger.id,
			shiftKey: true,
			clientX,
			clientY,
		});

		expect(clearSpy.calledWith(resetTimeout)).to.be.true;

		// cleanup pointerdown - because it breaks other tests
		await finger.down().up();
	});

	it('zooms out when dragged box is larger than map', async () => {

		const smallMap = new LeafletMap(createContainer('75px', '75px'), {
			center: [0, 0],
			zoom: 10,
			zoomAnimation: false
		});

		finger.moveTo(50, 50).down(shift);
		finger.moveBy(150, 150, shift).up();

		await finger;

		expect(smallMap.getZoom()).to.eql(9);

		finger.moveTo(50, 50).down(shift);
		finger.moveBy(300, 300, shift).up();

		await finger;

		expect(smallMap.getZoom()).to.eql(7);

		removeMapContainer(smallMap, smallMap.getContainer());
	});

	it('doesn\'t break the map when a tiny box collapses to a point at very high zoom (#6709)', async () => {
		map.setView([50, 100], 50);

		finger.moveTo(100, 100).down(shift);
		await finger.moveBy(1, 1, shift).up();

		expect(map.getZoom()).to.eql(50);
		expect(map.getCenter()).to.be.nearLatLng([50, 100]);
	});


	it('sets originalEvent to the pointerup event in move and zoom events', async () => {
		const log = [];
		map.on('movestart move moveend zoomstart zoom zoomend', e => log.push(e.originalEvent));

		finger.moveTo(100, 100).down(shift);
		await finger.moveBy(100, 100, shift).up();

		expect(log.length).to.be.greaterThan(2);
		expect(log.every(ev => ev?.type === 'pointerup')).to.be.true;
	});

	it('cancels a box being drawn when disabled', async () => {
		const boxEndSpy = sinon.spy();
		map.on('boxzoomend', boxEndSpy);

		finger.moveTo(100, 100).down(shift);
		await finger.moveBy(100, 100, shift);
		expect(map.getContainer().querySelectorAll('.leaflet-zoom-box').length).to.equal(1);

		map.boxZoom.disable();
		expect(map.getContainer().querySelectorAll('.leaflet-zoom-box').length).to.equal(0);
		expect(map.getContainer().classList.contains('leaflet-crosshair')).to.be.false;
		expect(map.boxZoom.moved()).to.be.false;

		await finger.up();
		expect(boxEndSpy.called).to.be.false;
		expect(map.getZoom()).to.equal(3);
	});
});
