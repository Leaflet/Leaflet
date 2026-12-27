import {CircleMarker, DomUtil, FeatureGroup, GeoJSON, ImageOverlay, LayerGroup, LeafletMap, Marker, Point, Polygon, Polyline, Rectangle, Tooltip} from 'leaflet';
import sinon from 'sinon';
import UIEventSimulator from 'ui-event-simulator';
import {createContainer, removeMapContainer, Finger} from '../SpecHelper.js';

describe('Tooltip', () => {
	let container, map;
	const center = [55.8, 37.6];

	beforeEach(() => {
		container = createContainer();
		map = new LeafletMap(container);
		map.setView(center, 6);
	});

	afterEach(() => {
		removeMapContainer(map, container);
	});

	it('opens on marker pointerover and close on pointerout', () => {
		const layer = new Marker(center).addTo(map);

		layer.bindTooltip('Tooltip');

		UIEventSimulator.fire('pointerover', layer._icon, {relatedTarget: map._container});

		expect(map.hasLayer(layer._tooltip)).to.be.true;

		UIEventSimulator.fire('pointerout', layer._icon, {relatedTarget: map._container});
		expect(map.hasLayer(layer._tooltip)).to.be.false;
	});

	it('opens on marker focus and closes on blur', () => {
		const layer = new Marker(center).addTo(map);

		layer.bindTooltip('Tooltip');

		const element = layer.getElement();

		element.focus({focusVisible: true});

		expect(map.hasLayer(layer._tooltip)).to.be.true;

		element.blur();
		expect(map.hasLayer(layer._tooltip)).to.be.false;
	});

	it('doesn\'t open on marker focus that isn\'t focus-visible (e.g. by mouse)', () => {
		const layer = new Marker(center).addTo(map);

		layer.bindTooltip('Tooltip');
		layer.getElement().focus({focusVisible: false});

		expect(map.hasLayer(layer._tooltip)).to.be.false;
	});

	it('opens on marker focus and closes on blur when first bound, then added to map', () => {
		const layer = new Marker(center);

		layer.bindTooltip('Tooltip').addTo(map);

		const element = layer.getElement();

		element.focus({focusVisible: true});

		expect(map.hasLayer(layer._tooltip)).to.be.true;

		element.blur();
		expect(map.hasLayer(layer._tooltip)).to.be.false;
	});

	it('opens on marker focus and closes on blur in layer group', () => {
		const marker1 = new Marker([41.18, 9.45], {description: 'Marker 1'});
		const marker2 = new Marker([41.18, 9.46], {description: 'Marker 2'});
		const group = new FeatureGroup([marker1, marker2]).addTo(map);
		group.bindTooltip(layer => `Group tooltip: ${layer.options.description}`);

		const element1 = marker1.getElement();
		const element2 = marker2.getElement();

		element1.focus({focusVisible: true});

		expect(map.hasLayer(group._tooltip)).to.be.true;
		expect(group._tooltip._container.innerHTML).to.equal('Group tooltip: Marker 1');

		element1.blur();
		expect(map.hasLayer(group._tooltip)).to.be.false;

		element2.focus({focusVisible: true});

		expect(map.hasLayer(group._tooltip)).to.be.true;
		expect(group._tooltip._container.innerHTML).to.equal('Group tooltip: Marker 2');

		element2.blur();
		expect(map.hasLayer(group._tooltip)).to.be.false;
	});

	it('opens on focus of a marker added to a layer group later', () => {
		const group = new GeoJSON().bindTooltip('Tooltip').addTo(map);
		group.addData({type: 'Point', coordinates: [9.45, 41.18]});

		const element = group.getLayers()[0].getElement();

		element.focus({focusVisible: true});
		expect(group.isTooltipOpen()).to.be.true;

		element.blur();
		expect(group.isTooltipOpen()).to.be.false;
	});

	it('opens on focus of a marker in a nested group', () => {
		const group = new GeoJSON().addTo(map).bindTooltip('Tooltip');
		group.addData({type: 'MultiPoint', coordinates: [[9.45, 41.18], [9.46, 41.18]]});

		const [, marker2] = group.getLayers()[0].getLayers();
		marker2.getElement().focus({focusVisible: true});

		expect(group.isTooltipOpen()).to.be.true;
		expect(group.getTooltip()._source).to.equal(marker2);
	});

	it('doesn\'t open on focus of a layer removed from the layer group', () => {
		const overlay = new ImageOverlay('', [[41, 9], [42, 10]]); // keeps its element when removed from the map
		const group = new FeatureGroup([overlay]).addTo(map).bindTooltip('Tooltip');

		group.removeLayer(overlay);
		overlay.addTo(map);
		overlay.getElement().tabIndex = 0;
		overlay.getElement().focus({focusVisible: true});

		expect(group.isTooltipOpen()).to.be.false;
	});

	it('opens on focus of a layer added to the layer group while it\'s not on the map once it is', () => {
		const marker = new Marker([41.18, 9.45]).addTo(map);
		const group = new FeatureGroup().bindTooltip('Tooltip');
		group.addLayer(marker);

		marker.getElement().focus({focusVisible: true});
		expect(group.isTooltipOpen()).to.be.false;

		marker.getElement().blur();
		group.addTo(map);
		marker.getElement().focus({focusVisible: true});
		expect(group.isTooltipOpen()).to.be.true;
	});

	it('closes when the layer it\'s open on is removed from the layer group', () => {
		const marker1 = new Marker([41.18, 9.45]);
		const marker2 = new Marker([41.18, 9.46]);
		const group = new FeatureGroup([marker1, marker2]).addTo(map).bindTooltip('Tooltip');

		UIEventSimulator.fire('pointerover', marker2.getElement(), {relatedTarget: map._container});

		group.removeLayer(marker1);
		expect(group.isTooltipOpen()).to.be.true;

		group.removeLayer(marker2);
		expect(group.isTooltipOpen()).to.be.false;
	});

	it('closes a tooltip on a MultiPoint marker when the GeoJSON is cleared', () => {
		const group = new GeoJSON({type: 'MultiPoint', coordinates: [[9.45, 41.18], [9.46, 41.18]]})
			.addTo(map).bindTooltip('Tooltip');
		const [, marker] = group.getLayers()[0].getLayers();

		UIEventSimulator.fire('pointerover', marker.getElement(), {relatedTarget: map._container});
		expect(group.isTooltipOpen()).to.be.true;
		expect(group.getTooltip()._source).to.equal(marker);

		group.clearLayers();
		expect(group.isTooltipOpen()).to.be.false;
	});

	it('opens on marker focus and ignore layers without getElement function', () => {
		const marker1 = new Marker([41.18, 9.45]);
		const someLayerWithoutGetElement = new LayerGroup();
		const group = new FeatureGroup([marker1, someLayerWithoutGetElement]).addTo(map);
		group.bindTooltip('Tooltip');
		expect(() => {
			UIEventSimulator.fire('focus', marker1.getElement());
		}).to.not.throw();
	});


	it('is mentioned in aria-describedby of a bound layer', () => {
		const layer = new Marker(center).addTo(map);

		layer.bindTooltip('Tooltip');
		const element = layer.getElement();

		element.focus({focusVisible: true});

		const tooltip = layer.getTooltip();
		expect(element.getAttribute('aria-describedby')).to.equal(tooltip._container.id);
	});

	it('is mentioned in aria-describedby of a bound layer group', () => {
		const marker1 = new Marker([41.18, 9.45], {description: 'Marker 1'});
		const marker2 = new Marker([41.18, 9.46], {description: 'Marker 2'});
		const group = new FeatureGroup([marker1, marker2]).addTo(map);
		group.bindTooltip(layer => `Group tooltip: ${layer.options.description}`);

		const element = marker2.getElement();

		element.focus({focusVisible: true});

		const tooltip = group.getTooltip();
		expect(element.getAttribute('aria-describedby')).to.equal(tooltip._container.id);
		expect(marker1.getElement().hasAttribute('aria-describedby')).to.be.false;
	});

	it('is mentioned in aria-describedby of a layer it was toggled on', () => {
		const layer = new Marker(center).addTo(map);
		layer.bindTooltip('Tooltip').toggleTooltip();

		expect(layer.getElement().getAttribute('aria-describedby')).to.equal(layer.getTooltip()._container.id);
	});

	it('is removed from aria-describedby when it closes or is unbound', () => {
		const layer = new Marker(center).addTo(map);
		const element = layer.getElement();

		layer.bindTooltip('Tooltip').openTooltip();
		layer.closeTooltip();
		expect(element.hasAttribute('aria-describedby')).to.be.false;

		layer.openTooltip();
		layer.unbindTooltip();
		expect(element.hasAttribute('aria-describedby')).to.be.false;
	});

	it('is removed from aria-describedby of a group member when it closes', () => {
		const marker = new Marker(center);
		const group = new FeatureGroup([marker]).addTo(map);
		group.bindTooltip('Tooltip');

		marker.getElement().focus({focusVisible: true});
		expect(marker.getElement().getAttribute('aria-describedby')).to.equal(group.getTooltip()._container.id);
		group.closeTooltip();
		expect(marker.getElement().hasAttribute('aria-describedby')).to.be.false;
	});

	it('leaves an aria-describedby set by someone else since it opened', () => {
		const layer = new Marker(center).bindTooltip('Tooltip').addTo(map);
		layer.openTooltip();
		layer.getElement().setAttribute('aria-describedby', 'my-help');
		layer.closeTooltip();
		expect(layer.getElement().getAttribute('aria-describedby')).to.equal('my-help');
	});

	it('preserves existing descriptions when opening and closing', () => {
		const layer = new Marker(center).bindTooltip('Tooltip').addTo(map);
		const element = layer.getElement();
		element.setAttribute('aria-describedby', 'first-help second-help');

		layer.openTooltip();
		const tooltipId = layer.getTooltip().getElement().id;
		expect(element.getAttribute('aria-describedby')).to.equal(`first-help second-help ${tooltipId}`);

		layer.closeTooltip();
		expect(element.getAttribute('aria-describedby')).to.equal('first-help second-help');
	});

	it('removes only its own reference and does not duplicate it', () => {
		const layer = new Marker(center).bindTooltip('Tooltip').addTo(map);
		const element = layer.getElement();
		layer.openTooltip();
		const tooltipId = layer.getTooltip().getElement().id;

		element.setAttribute('aria-describedby', `${tooltipId} my-help`);
		layer.closeTooltip();
		expect(element.getAttribute('aria-describedby')).to.equal('my-help');

		element.setAttribute('aria-describedby', `my-help ${tooltipId}`);
		layer.openTooltip();
		expect(element.getAttribute('aria-describedby')).to.equal(`my-help ${tooltipId}`);
	});

	it('stays open on marker when permanent', () => {
		const layer = new Marker(center).addTo(map);

		layer.bindTooltip('Tooltip', {permanent: true});
		expect(map.hasLayer(layer._tooltip)).to.be.true;
	});

	it('can be added with bindTooltip before added to the map', () => {
		const layer = new Marker(center);

		layer.bindTooltip('Tooltip', {permanent: true});
		expect(map.hasLayer(layer._tooltip)).to.be.false;
		layer.addTo(map);
		expect(map.hasLayer(layer._tooltip)).to.be.true;
	});

	it('is removed when removing marker', () => {
		const layer = new Marker(center).addTo(map);

		layer.bindTooltip('Tooltip', {permanent: true});
		expect(map.hasLayer(layer._tooltip)).to.be.true;
		layer.remove();
		expect(map.hasLayer(layer._tooltip)).to.be.false;
	});

	it('is not interactive by default', () => {
		const layer = new Marker(center).addTo(map);
		const spy = sinon.spy();

		layer.bindTooltip('Tooltip', {permanent: true});
		layer._tooltip.on('click', spy);
		UIEventSimulator.fire('click', layer._tooltip._container);
		expect(spy.called).to.be.false;
	});

	it('can be made interactive', () => {
		const layer = new Marker(center).addTo(map);
		const spy = sinon.spy();

		layer.bindTooltip('Tooltip', {permanent: true, interactive: true});
		layer._tooltip.on('click', spy);
		UIEventSimulator.fire('click', layer._tooltip._container);
		expect(spy.calledOnce).to.be.true;
	});

	it('events are propagated to bound layer', () => {
		const layer = new Marker(center).addTo(map);
		const spy = sinon.spy();
		layer.on('click', spy);

		layer.bindTooltip('Tooltip', {permanent: true, interactive: true});
		UIEventSimulator.fire('click', layer._tooltip._container);
		expect(spy.calledOnce).to.be.true;
	});

	it('has class leaflet-interactive', () => {
		const layer = new Marker(center).addTo(map);
		layer.bindTooltip('Tooltip', {permanent: true, interactive: true});
		expect(layer._tooltip._container.classList.contains('leaflet-interactive')).to.be.true;
	});

	it('has not class leaflet-interactive', () => {
		const layer = new Marker(center).addTo(map);
		layer.bindTooltip('Tooltip', {permanent: true});
		expect(layer._tooltip._container.classList.contains('leaflet-interactive')).to.be.false;
	});

	it('can be forced on left direction', () => {
		const layer = new Marker(center).addTo(map);
		const spy = sinon.spy();
		layer.on('click', spy);

		layer.bindTooltip('A long tooltip that should be displayed on the left', {permanent: true, direction: 'left', interactive: true});
		expect(map.hasLayer(layer._tooltip)).to.be.true;
		UIEventSimulator.fireAt('click', 150, 180);  // Marker is on the map center, which is 400px large.
		expect(spy.calledOnce).to.be.true;
	});

	it('honours offset on left direction', () => {
		const layer = new Marker(center).addTo(map);
		const spy = sinon.spy();
		layer.on('click', spy);

		layer.bindTooltip('A long tooltip that should be displayed on the left', {permanent: true, direction: 'left', interactive: true, offset: [-20, -20]});
		expect(map.hasLayer(layer._tooltip)).to.be.true;
		UIEventSimulator.fireAt('click', 150, 180);
		expect(spy.calledOnce).to.be.false;
		UIEventSimulator.fireAt('click', 130, 160);
		expect(spy.calledOnce).to.be.true;
	});

	it('does not mirror a Point offset in place', () => {
		const offset = new Point(20, 0);
		const layer = new Marker(map.containerPointToLatLng([300, 200])).addTo(map);

		layer.bindTooltip('Tooltip', {permanent: true, offset});
		expect(offset.x).to.equal(20);

		const pos = DomUtil.getPosition(layer.getTooltip().getElement());
		layer.getTooltip().update();
		expect(DomUtil.getPosition(layer.getTooltip().getElement())).to.eql(pos);
	});

	it('can be forced on top direction', () => {
		const layer = new CircleMarker(center).addTo(map);
		const spy = sinon.spy();
		layer.on('click', spy);

		layer.bindTooltip('A tooltip that should be displayed on the top', {permanent: true, direction: 'top', interactive: true});
		expect(map.hasLayer(layer._tooltip)).to.be.true;
		UIEventSimulator.fireAt('click', 200, 180);  // Marker is on the map center, which is 400px large.
		expect(spy.calledOnce).to.be.true;
	});

	it('honours offset on top direction', () => {
		const layer = new CircleMarker(center).addTo(map);
		const spy = sinon.spy();
		layer.on('click', spy);

		layer.bindTooltip('A tooltip that should be displayed on the top', {permanent: true, direction: 'top', interactive: true, offset: [-20, -20]});
		UIEventSimulator.fireAt('click', 200, 180);
		expect(spy.calledOnce).to.be.false;
		UIEventSimulator.fireAt('click', 180, 150);
		expect(spy.calledOnce).to.be.true;
	});

	it('can be forced on bottom direction', () => {
		const layer = new CircleMarker(center).addTo(map);
		const spy = sinon.spy();
		layer.on('click', spy);

		layer.bindTooltip('A tooltip that should be displayed on the bottom', {permanent: true, direction: 'bottom', interactive: true});
		expect(map.hasLayer(layer._tooltip)).to.be.true;
		UIEventSimulator.fireAt('click', 200, 220);  // Marker is on the map center, which is 400px large.
		expect(spy.calledOnce).to.be.true;
	});

	it('honours offset on bottom direction', () => {
		const layer = new CircleMarker(center).addTo(map);
		const spy = sinon.spy();
		layer.on('click', spy);

		layer.bindTooltip('A tooltip that should be displayed on the bottom', {permanent: true, direction: 'bottom', interactive: true, offset: [20, 20]});
		expect(map.hasLayer(layer._tooltip)).to.be.true;
		UIEventSimulator.fireAt('click', 200, 220);
		expect(spy.calledOnce).to.be.false;
		UIEventSimulator.fireAt('click', 220, 230);
		expect(spy.calledOnce).to.be.true;
	});

	it('can be forced on center', () => {
		const layer = new Marker(center).addTo(map);
		const spy = sinon.spy();
		layer.on('click', spy);

		layer.bindTooltip('A tooltip that should be displayed on the center', {permanent: true, direction: 'center', interactive: true});
		expect(map.hasLayer(layer._tooltip)).to.be.true;
		UIEventSimulator.fireAt('click', 150, 180);  // Marker is on the map center, which is 400px large.
		expect(spy.calledOnce).to.be.true;
	});

	it('is positioned the same way in a right-to-left container', () => {
		const directions = ['left', 'right', 'top', 'bottom', 'center'];
		const rects = () => directions.map((direction) => {
			const tooltip = new Tooltip({permanent: true, direction}).setLatLng(center).setContent('Tooltip').addTo(map);
			const {left, top} = tooltip.getElement().getBoundingClientRect();
			tooltip.remove();
			return {left, top};
		});

		const ltr = rects();
		container.style.direction = 'rtl';
		expect(rects()).to.eql(ltr);
	});

	it('does not measure itself again when the map zooms', () => {
		new Tooltip({permanent: true, direction: 'top'}).setLatLng(center).setContent('Tooltip').addTo(map);
		const offsetWidth = sinon.spy(HTMLElement.prototype, 'offsetWidth', ['get']);

		map.setZoom(8, {animate: false});
		offsetWidth.get.restore();

		expect(offsetWidth.get.called).to.be.false;
	});

	it('keeps its position when its content is changed in place', async () => {
		const tooltip = new Tooltip({permanent: true, direction: 'top'}).setLatLng(center).setContent('<span>T</span>').addTo(map);
		const el = tooltip.getElement();
		const centerX = () => { const {left, right} = el.getBoundingClientRect(); return (left + right) / 2; };
		const before = centerX();

		el.firstChild.textContent = 'A much longer tooltip';
		await new Promise((resolve) => { requestAnimationFrame(() => setTimeout(resolve)); });

		expect(centerX()).to.be.closeTo(before, 1);
	});

	it('replaces the direction class when the direction changes', () => {
		const layer = new Marker(center).addTo(map);
		layer.bindTooltip('Tooltip', {permanent: true, direction: 'center'});
		const tooltip = layer._tooltip;
		expect(tooltip._container.classList.contains('leaflet-tooltip-center')).to.be.true;

		tooltip.options.direction = 'top';
		tooltip.update();
		expect(tooltip._container.classList.contains('leaflet-tooltip-center')).to.be.false;
		expect(tooltip._container.classList.contains('leaflet-tooltip-top')).to.be.true;
	});

	it('honours opacity option', () => {
		const layer = new Marker(center).addTo(map);
		layer.bindTooltip('Tooltip', {permanent: true, opacity: 0.57});
		expect(layer._tooltip._container.style.opacity).to.eql('0.57');
	});

	it('can change opacity with setOpacity', () => {
		const layer = new Marker(center).addTo(map);
		layer.bindTooltip('Tooltip', {permanent: true});
		expect(layer._tooltip._container.style.opacity).to.eql('0.9');
		layer._tooltip.setOpacity(0.57);
		expect(layer._tooltip._container.style.opacity).to.eql('0.57');
	});

	it('uses a function as tooltip content with a FeatureGroup', () => {
		const marker1 = new Marker([55.8, 37.6], {description: 'I\'m marker 1.'});
		const marker2 = new Marker([54.6, 38.2], {description: 'I\'m marker 2.'});
		const group = new FeatureGroup([marker1, marker2]).addTo(map);

		group.bindTooltip(layer => layer.options.description);

		// open tooltip on marker1
		UIEventSimulator.fire('pointerover', marker1._icon, {relatedTarget: map._container});
		expect(map.hasLayer(group._tooltip)).to.be.true;
		expect(group._tooltip._container.innerHTML).to.equal('I\'m marker 1.');

		// open tooltip on marker2
		UIEventSimulator.fire('pointerover', marker2._icon, {relatedTarget: map._container});
		expect(map.hasLayer(group._tooltip)).to.be.true;
		expect(group._tooltip._container.innerHTML).to.equal('I\'m marker 2.');
	});

	it('opens on polygon pointerover and close on pointerout', () => {
		const layer = new Polygon([[55.8, 37.6], [55.9, 37.6], [55.8, 37.5]]).addTo(map);

		layer.bindTooltip('Tooltip');

		UIEventSimulator.fire('pointerover', layer._path, {relatedTarget: map._container});

		expect(map.hasLayer(layer._tooltip)).to.be.true;

		UIEventSimulator.fire('pointerout', layer._path, {relatedTarget: map._container});
		expect(map.hasLayer(layer._tooltip)).to.be.false;
	});

	it('stays open on polygon when permanent', () => {
		const layer = new Polygon([[55.8, 37.6], [55.9, 37.6], [55.8, 37.5]]).addTo(map);

		layer.bindTooltip('Tooltip', {permanent: true});
		expect(map.hasLayer(layer._tooltip)).to.be.true;
	});

	it('can be added on polygon with bindTooltip before being added to the map', () => {
		const layer = new Polygon([[55.8, 37.6], [55.9, 37.6], [55.8, 37.5]]);

		layer.bindTooltip('Tooltip', {permanent: true});
		expect(map.hasLayer(layer._tooltip)).to.be.false;
		layer.addTo(map);
		expect(map.hasLayer(layer._tooltip)).to.be.true;
		layer.remove();
		expect(map.hasLayer(layer._tooltip)).to.be.false;
		layer.addTo(map);
		expect(map.hasLayer(layer._tooltip)).to.be.true;
	});

	it('opens on polyline pointerover and close on pointerout', () => {
		const layer = new Polyline([[55.8, 37.6], [55.9, 37.6], [55.8, 37.5]]).addTo(map);

		layer.bindTooltip('Tooltip');

		UIEventSimulator.fire('pointerover', layer._path, {relatedTarget: map._container});

		expect(map.hasLayer(layer._tooltip)).to.be.true;

		UIEventSimulator.fire('pointerout', layer._path, {relatedTarget: map._container});
		expect(map.hasLayer(layer._tooltip)).to.be.false;
	});

	it('stays open on polyline when permanent', () => {
		const layer = new Polyline([[55.8, 37.6], [55.9, 37.6], [55.8, 37.5]]).addTo(map);

		layer.bindTooltip('Tooltip', {permanent: true});
		expect(map.hasLayer(layer._tooltip)).to.be.true;
	});

	it('can be added on polyline with bindTooltip before added to the map', () => {
		const layer = new Polyline([[55.8, 37.6], [55.9, 37.6], [55.8, 37.5]]);

		layer.bindTooltip('Tooltip', {permanent: true});
		expect(map.hasLayer(layer._tooltip)).to.be.false;
		layer.addTo(map);
		expect(map.hasLayer(layer._tooltip)).to.be.true;
		layer.remove();
		expect(map.hasLayer(layer._tooltip)).to.be.false;
		layer.addTo(map);
		expect(map.hasLayer(layer._tooltip)).to.be.true;
	});

	it('is opened when tapping on touch', () => {
		const layer = new Marker(center).addTo(map);

		layer.bindTooltip('Tooltip');
		expect(map.hasLayer(layer._tooltip)).to.be.false;
		UIEventSimulator.fire('click', layer._icon);
		expect(map.hasLayer(layer._tooltip)).to.be.true;
	});

	it('is closed if not permanent when clicking on the map elsewhere on touch', () => {
		const layer = new Marker(center).addTo(map);

		layer.bindTooltip('Tooltip');
		UIEventSimulator.fire('click', layer._icon);
		expect(map.hasLayer(layer._tooltip)).to.be.true;
		UIEventSimulator.fire('click', map._container);
		expect(map.hasLayer(layer._tooltip)).to.be.false;
	});


	it('opens with map.openTooltip', (done) => {
		map.on('tooltipopen', (e) => {
			expect(map.hasLayer(e.tooltip)).to.be.true;
			done();
		});
		map.openTooltip('Tooltip', center);
	});

	it('map.openTooltip considers interactive option', () => {
		const spy = sinon.spy();
		const tooltip = new Tooltip({interactive: true, permanent: true})
			.setContent('Tooltip')
			.on('click', spy);
		map.openTooltip(tooltip, center);

		UIEventSimulator.fire('click', tooltip._container);
		expect(spy.calledOnce).to.be.true;
	});

	it('can call closeTooltip while not on the map', () => {
		const layer = new Marker(center);
		layer.bindTooltip('Tooltip', {interactive: true});
		layer.closeTooltip();
	});

	it('can call toggleTooltip while not on the map', () => {
		const layer = new Marker(center);
		layer.bindTooltip('Tooltip');
		layer.toggleTooltip();
		expect(layer.isTooltipOpen()).to.be.false;
	});

	it('returns the layer from closeTooltip with or without a bound tooltip', () => {
		const layer = new Marker(center).addTo(map);
		expect(layer.closeTooltip()).to.equal(layer);
		layer.bindTooltip('Tooltip').openTooltip();
		expect(layer.closeTooltip()).to.equal(layer);
	});

	it('reports a tooltip as closed when none is bound', () => {
		const layer = new Marker(center).addTo(map);
		expect(layer.isTooltipOpen()).to.be.false;
	});

	it('opens a tooltip and follow the pointer (sticky)', () => {
		const layer = new Rectangle([[58, 39.7], [54, 35.3]]).addTo(map);
		layer.bindTooltip('Sticky', {sticky: true}).openTooltip();
		const tooltip = layer.getTooltip();
		expect(tooltip.getLatLng().equals(layer.getCenter())).to.be.true;

		UIEventSimulator.fireAt('click', 120, 120);
		const latlng = map.containerPointToLatLng([120, 120]);
		expect(tooltip.getLatLng().equals(latlng)).to.be.true;
	});

	it('opens a permanent tooltip and follow the pointer (sticky)', async () => {
		const layer = new Rectangle([[58, 39.7], [54, 35.3]]).addTo(map);
		layer.bindTooltip('Sticky', {sticky: true, permanent: true}).openTooltip();
		const tooltip = layer.getTooltip();
		expect(tooltip.getLatLng().equals(layer.getCenter())).to.be.true;

		await new Finger().moveTo(120, 120);

		const latlng = map.containerPointToLatLng([120, 120]);
		expect(tooltip.getLatLng().equals(latlng)).to.be.true;
	});

	it('follows the pointer over every layer of a group (sticky)', async () => {
		const group = new FeatureGroup([
			new Rectangle([[58, 33], [54, 37.4]]),
			new Rectangle([[58, 37.8], [54, 42]])
		]).bindTooltip('Sticky', {sticky: true, permanent: true}).addTo(map);
		const tooltip = group.getTooltip();

		// over the second rectangle, while the tooltip opened on the first
		await new Finger().moveTo(300, 200);

		const latlng = map.containerPointToLatLng([300, 200]);
		expect(tooltip.getLatLng().equals(latlng)).to.be.true;
	});

	it('closes existent tooltip on new bindTooltip call', () => {
		const layer = new Marker(center).addTo(map);
		const eventSpy = sinon.spy(layer, 'unbindTooltip');
		layer.bindTooltip('Tooltip1', {permanent: true});
		const tooltip1 = layer.getTooltip();
		layer.bindTooltip('Tooltip2').openTooltip();
		layer.unbindTooltip.restore(); // unwrap the spy
		expect(map.hasLayer(tooltip1)).to.be.false;
		expect(eventSpy.calledOnce).to.be.true;
	});

	it('don\'t opens the tooltip on marker pointerover while dragging map', (done) => {
		// Sometimes the pointer is moving faster then the map while dragging and then the marker can be hover and
		// the tooltip opened / closed.
		const layer = new Marker(center).addTo(map).bindTooltip('Tooltip');
		const tooltip = layer.getTooltip();

		// simulate map dragging
		map.dragging.moving =  () => true;

		UIEventSimulator.fireAt('pointerover', 210, 195);
		expect(tooltip.isOpen()).to.be.false;

		// simulate map not dragging anymore
		map.dragging.moving = () => false;

		map.on('moveend', () => {
			expect(tooltip.isOpen()).to.be.false;

			UIEventSimulator.fireAt('pointerover', 210, 195);
			expect(tooltip.isOpen()).to.be.true;

			done();
		});

		// calls moveend and triggers openTooltip if the layer was added to the map
		map.setView(map.getCenter());

	});

	it('closes the tooltip on marker pointerout while dragging map and don\'t open it again', () => {
		// Sometimes the pointer is moving faster then the map while dragging and then the marker can be hover and
		// the tooltip opened / closed.
		const layer = new Marker(center).addTo(map).bindTooltip('Tooltip');
		const tooltip = layer.getTooltip();

		// open tooltip before "dragging map"
		UIEventSimulator.fireAt('pointerover', 210, 195);
		expect(tooltip.isOpen()).to.be.true;

		// simulate map dragging
		map.dragging.moving = () => true;
		UIEventSimulator.fire('pointerout', layer._icon, {relatedTarget: map._container});
		expect(tooltip.isOpen()).to.be.false;

		// tooltip should not open again while dragging
		UIEventSimulator.fireAt('pointerover', 210, 195);
		expect(tooltip.isOpen()).to.be.false;
	});

	it('opens the tooltip if the tooltip is loaded while the map is dragging.', () => {
		// simulate map dragging
		map.dragging.moving = () => true;

		// If tooltips are dynamically loaded while the map is dragging, they need
		// to be loaded when the dragging stops.
		const layer = new Marker(center).bindTooltip('Tooltip', {permanent: true});
		map.addLayer(layer);

		// simulate map not dragging anymore
		map.dragging.moving = () => false;

		// Actually triggers both movestart and moveend.
		map.setView([51.505, -0.09], 13);

		// The tooltip is loaded now!
		expect(map.hasLayer(layer._tooltip)).to.be.true;
		const tooltip = layer.getTooltip();
		expect(tooltip.isOpen()).to.be.true;
	});

	it('opens tooltip with passed latlng position while initializing', () => {
		const tooltip = new Tooltip(center)
			.addTo(map);
		expect(map.hasLayer(tooltip)).to.be.true;
	});

	it('opens tooltip with passed latlng and options position while initializing', () => {
		const tooltip = new Tooltip(center, {className: 'testClass'})
			.addTo(map);
		expect(map.hasLayer(tooltip)).to.be.true;
		expect(tooltip.getElement().classList.contains('testClass')).to.be.true;
	});

	it('adds tooltip with passed content in options while initializing', () => {
		const tooltip = new Tooltip(center, {content: 'Test'})
			.addTo(map);
		expect(map.hasLayer(tooltip)).to.be.true;
		expect(tooltip.getContent()).to.equal('Test');
	});

	// Related to #8558
	it('references the correct targets in tooltipopen event with multiple markers bound to same tooltip', () => {
		const marker1 = new Marker(center, {testId: 'markerA'});
		const marker2 = new Marker([57.123076977278, 44.861962891635], {testId: 'markerB'});
		map.addLayer(marker1);
		map.addLayer(marker2);

		const tooltip = new Tooltip().setContent('test');

		const layer1 = marker1.bindTooltip(tooltip);
		const layer2 = marker2.bindTooltip(tooltip);

		const spy = sinon.spy();
		const spy2 = sinon.spy();

		layer1.on('tooltipopen', (e) => {
			spy();
			expect(e.target.options.testId).to.eql('markerA');
		});

		layer2.on('tooltipopen', (e) => {
			spy2();
			expect(e.target.options.testId).to.eql('markerB');
		});

		expect(spy.called).to.be.false;
		layer1.openTooltip().closeTooltip();
		expect(spy.called).to.be.true;
		expect(spy2.called).to.be.false;
		layer2.openTooltip();
		expect(spy2.called).to.be.true;
	});

	it('stays on its marker when another marker bound to the same tooltip moves or is removed', () => {
		const tooltip = new Tooltip().setContent('test');
		const marker1 = new Marker(center).bindTooltip(tooltip).addTo(map);
		const marker2 = new Marker([56, 38]).bindTooltip(tooltip).addTo(map);
		marker2.openTooltip();

		marker1.setLatLng([55, 37]);
		expect(tooltip.getLatLng()).to.be.nearLatLng([56, 38]);
		marker1.remove();
		expect(map.hasLayer(tooltip)).to.be.true;

		marker2.setLatLng([56.5, 38.5]);
		expect(tooltip.getLatLng()).to.be.nearLatLng([56.5, 38.5]);
		marker2.remove();
		expect(map.hasLayer(tooltip)).to.be.false;
	});

	it('closes a group tooltip when the group is removed', () => {
		const group = new FeatureGroup([new Marker(center)]).bindTooltip('test').addTo(map);
		group.openTooltip();

		group.remove();
		expect(map.hasLayer(group.getTooltip())).to.be.false;
	});

	const focusListeners = spy => spy.args.filter(([type]) => type === 'focus').map(args => args[1]);

	it('removes focus listeners after unbinding tooltip from Layer', () => {
		const marker = new Marker([51.515, -0.09]).addTo(map);
		const el = marker.getElement();
		const add = sinon.spy(el, 'addEventListener');
		const remove = sinon.spy(el, 'removeEventListener');

		marker
			.bindTooltip('Tooltip that will be unbinded')
			.openTooltip();

		expect(focusListeners(add)).to.have.length(1);

		marker.unbindTooltip();

		expect(() => UIEventSimulator.fire('focus', el)).to.not.throw();
		expect(focusListeners(remove)).to.eql(focusListeners(add));
	});

	it('removes focus listeners after unbinding tooltip from FeatureGroup', () => {

		const marker = new Marker([51.515, -0.09]);
		const layergroup = new FeatureGroup([marker]).addTo(map);
		const el = marker.getElement();
		const add = sinon.spy(el, 'addEventListener');
		const remove = sinon.spy(el, 'removeEventListener');

		layergroup
			.bindTooltip('Tooltip that will be unbinded in two seconds')
			.openTooltip();

		expect(focusListeners(add)).to.have.length(1);

		layergroup.unbindTooltip();

		expect(() => UIEventSimulator.fire('focus', el)).to.not.throw();
		expect(focusListeners(remove)).to.eql(focusListeners(add));
	});

	it('switches handlers when rebound with different options', () => {
		const layer = new Marker(center).addTo(map);

		layer.bindTooltip('Tooltip').bindTooltip('Tooltip', {permanent: true});
		UIEventSimulator.fire('pointerout', layer._icon, {relatedTarget: map._container});
		expect(layer.isTooltipOpen()).to.be.true;

		map.removeLayer(layer).addLayer(layer);
		expect(layer.isTooltipOpen()).to.be.true;

		layer.bindTooltip('Tooltip', {permanent: false});
		UIEventSimulator.fire('pointerover', layer._icon, {relatedTarget: map._container});
		expect(layer.isTooltipOpen()).to.be.true;
	});

	it('opens on focus after the layer is removed and added again', () => {
		const layer = new Marker(center).addTo(map).bindTooltip('Tooltip');

		map.removeLayer(layer).addLayer(layer);
		layer.getElement().focus({focusVisible: true});

		expect(layer.isTooltipOpen()).to.be.true;
	});

	it('doesn\'t add focus listeners on add after unbinding', () => {
		const layer = new Marker(center, {autoPanOnFocus: false}).bindTooltip('Tooltip').addTo(map);

		layer.unbindTooltip();
		const add = sinon.spy(EventTarget.prototype, 'addEventListener');
		map.removeLayer(layer).addLayer(layer);
		add.restore();

		expect(focusListeners(add)).to.eql([]);
	});
});
