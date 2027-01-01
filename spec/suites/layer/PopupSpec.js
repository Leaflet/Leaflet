import {DivIcon, DomUtil, FeatureGroup, DefaultIcon, LeafletMap, Marker, Point, Polygon, Popup} from 'leaflet';
import sinon from 'sinon';
import {onTestFinished} from 'vitest';
import UIEventSimulator from 'ui-event-simulator';
import {createContainer, removeMapContainer, Finger} from '../SpecHelper.js';

describe('Popup', () => {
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


	it('clears its content when set to an empty string', () => {
		const popup = new Popup().setLatLng(center).setContent('Old content').openOn(map);
		popup.setContent('');
		expect(popup._contentNode.innerHTML).to.equal('');
	});

	// https://github.com/Leaflet/Leaflet/issues/3922
	it('keeps fragment content when reopened', () => {
		const button = document.createElement('button');
		const fragment = document.createDocumentFragment();
		fragment.append(button);

		const marker = new Marker(center).addTo(map).bindPopup(fragment).openPopup();
		marker.closePopup().openPopup();

		expect(marker.getPopup()._contentNode.firstChild).to.equal(button);
	});

	it('keeps fragment content when a group popup switches between fragments', () => {
		const marker1 = new Marker(center);
		const marker2 = new Marker([54.6, 38.2]);
		const group = new FeatureGroup([marker1, marker2]).addTo(map);

		const buttons = new Map(), fragments = new Map();
		for (const marker of [marker1, marker2]) {
			const button = document.createElement('button');
			const fragment = document.createDocumentFragment();
			fragment.append(button);
			buttons.set(marker, button);
			fragments.set(marker, fragment);
		}
		group.bindPopup(layer => fragments.get(layer));

		for (const marker of [marker1, marker2, marker1]) {
			group.fire('click', {latlng: marker.getLatLng(), propagatedFrom: marker});
			expect(group.getPopup()._contentNode.firstChild).to.equal(buttons.get(marker));
		}
	});

	it('closes on map click when map has closePopupOnClick option', () => {
		map.options.closePopupOnClick = true;

		const popup = new Popup()
			.setLatLng(center)
			.openOn(map);

		UIEventSimulator.fire('click', container);

		expect(map.hasLayer(popup)).to.be.false;
	});

	it('closes on map click when popup has closeOnClick option', () => {
		map.options.closePopupOnClick = false;

		const popup = new Popup({closeOnClick: true})
			.setLatLng(center)
			.openOn(map);

		UIEventSimulator.fire('click', container);

		expect(map.hasLayer(popup)).to.be.false;
	});

	it('does not close on map click when popup has closeOnClick: false option', () => {
		map.options.closePopupOnClick = true;

		const popup = new Popup({closeOnClick: false})
			.setLatLng(center)
			.openOn(map);

		UIEventSimulator.fire('click', container);

		expect(map.hasLayer(popup)).to.be.true;
	});

	it('sets the default \'closeButtonLabel\' on the close button', () => {
		const popup = new Popup()
			.setLatLng(center)
			.openOn(map);

		expect(popup.getElement().querySelector('[aria-label="Close popup"]')).not.to.equal(null);
	});

	it('closes on Space on the close button', () => {
		const popup = new Popup()
			.setLatLng(center)
			.openOn(map);

		UIEventSimulator.fire('keydown', popup._closeButton, {key: ' '});
		expect(map.hasLayer(popup)).to.equal(false);
	});

	it('sets a custom \'closeButtonLabel\' on the close button', () => {
		const closeButtonLabel = 'TestLabel';
		const popup = new Popup({closeButtonLabel})
			.setLatLng(center)
			.openOn(map);

		expect(popup.getElement().querySelector(`[aria-label="${closeButtonLabel}"]`)).not.to.equal(null);
	});

	it('toggles its visibility when marker is clicked', () => {
		const marker = new Marker(center);
		map.addLayer(marker);

		marker.bindPopup('Popup1');
		expect(map.hasLayer(marker._popup)).to.be.false;

		// toggle open popup
		UIEventSimulator.fire('click', marker._icon);
		expect(map.hasLayer(marker._popup)).to.be.true;

		// toggle close popup
		UIEventSimulator.fire('click', marker._icon);
		expect(map.hasLayer(marker._popup)).to.be.false;
	});

	it('closes the open popup when rebinding with options', () => {
		const marker = new Marker(center).addTo(map).bindPopup('Popup1').openPopup();
		const popup = marker.getPopup();

		marker.bindPopup('Popup2', {maxWidth: 100});
		expect(map.hasLayer(popup)).to.be.false;
	});

	it('uses a function as popup content with a FeatureGroup', () => {
		const marker1 = new Marker(center);
		const marker2 = new Marker([54.6, 38.2]);
		const group = new FeatureGroup([marker1, marker2]).addTo(map);

		marker1.description = 'I\'m marker 1.';
		marker2.description = 'I\'m marker 2.';
		group.bindPopup(layer => layer.description);

		// toggle popup on marker1
		group.fire('click', {
			latlng: center,
			propagatedFrom: marker1
		});
		expect(map.hasLayer(group._popup)).to.be.true;
		expect(group._popup._contentNode.innerHTML).to.equal('I\'m marker 1.');

		// toggle popup on marker2
		group.fire('click', {
			latlng: [54.6, 38.2],
			propagatedFrom: marker2
		});
		expect(map.hasLayer(group._popup)).to.be.true;
		expect(group._popup._contentNode.innerHTML).to.equal('I\'m marker 2.');
	});

	it('uses a function as popup content for layers added to a FeatureGroup after bindPopup', () => {
		const marker1 = new Marker(center);
		const marker2 = new Marker([54.6, 38.2]);
		const group = new FeatureGroup([marker1]).addTo(map);

		marker1.description = 'I\'m marker 1.';
		marker2.description = 'I\'m marker 2.';
		group.bindPopup(layer => layer.description);

		group.addLayer(marker2);

		// toggle popup on marker1
		group.fire('click', {
			latlng: center,
			propagatedFrom: marker1
		});
		expect(map.hasLayer(group._popup)).to.be.true;
		expect(group._popup._contentNode.innerHTML).to.equal('I\'m marker 1.');

		// toggle popup on marker2
		group.fire('click', {
			latlng: [54.6, 38.2],
			propagatedFrom: marker2
		});
		expect(map.hasLayer(group._popup)).to.be.true;
		expect(group._popup._contentNode.innerHTML).to.equal('I\'m marker 2.');
	});

	it('should use a function for popup content when a source is passed to Popup', () => {
		const marker = new Marker(center).addTo(map);
		marker.description = 'I am a marker.';

		const popup = new Popup({}, marker).setLatLng(center).setContent(layer => layer.description).openOn(map);

		expect(map.hasLayer(popup)).to.be.true;
		expect(popup._contentNode.innerHTML).to.equal('I am a marker.');
	});

	it('triggers popupopen on marker when popup opens', () => {
		const marker1 = new Marker(center);
		const marker2 = new Marker([57.123076977278, 44.861962891635]);

		map.addLayer(marker1);
		map.addLayer(marker2);

		marker1.bindPopup('Popup1');
		marker2.bindPopup('Popup2');

		const spy = sinon.spy();

		marker1.on('popupopen', spy);

		expect(spy.called).to.be.false;
		marker2.openPopup();
		expect(spy.called).to.be.false;
		marker1.openPopup();
		expect(spy.called).to.be.true;
	});

	// Related to #8558
	it('references the correct targets in popupopen event with multiple markers bound to same popup', () => {
		const marker1 = new Marker(center, {testId: 'markerA'});
		const marker2 = new Marker([57.123076977278, 44.861962891635], {testId: 'markerB'});
		map.addLayer(marker1);
		map.addLayer(marker2);

		const popup = new Popup().setContent('test');

		marker2.bindPopup(popup);
		marker1.bindPopup(popup);

		const spy = sinon.spy();
		const spy2 = sinon.spy();

		marker1.on('popupopen', (e) => {
			spy();
			expect(e.target.options.testId).to.eql('markerA');
		});

		marker2.on('popupopen', (e) => {
			spy2();
			expect(e.target.options.testId).to.eql('markerB');
		});

		expect(spy.called).to.be.false;
		marker2.openPopup();
		expect(spy.called).to.be.false;
		expect(spy2.called).to.be.true;
		marker1.closePopup().openPopup();
		expect(spy.called).to.be.true;
	});

	it('triggers popupclose on marker when popup closes', () => {
		const marker1 = new Marker(center);
		const marker2 = new Marker([57.123076977278, 44.861962891635]);

		map.addLayer(marker1);
		map.addLayer(marker2);

		marker1.bindPopup('Popup1');
		marker2.bindPopup('Popup2');

		const spy = sinon.spy();

		marker1.on('popupclose', spy);

		expect(spy.called).to.be.false;
		marker2.openPopup();
		expect(spy.called).to.be.false;
		marker1.openPopup();
		expect(spy.called).to.be.false;
		marker2.openPopup();
		expect(spy.called).to.be.true;
		marker1.openPopup();
		marker1.closePopup();
		expect(spy.callCount).to.equal(2);
	});

	it('should take into account icon popupAnchor option', () => {
		const latlng = center;
		const offset = new Point(20, 30);

		const autoPanBefore = Popup.defaultOptions.autoPan;
		Popup.defaultOptions.autoPan = false;
		const popupAnchorBefore = DefaultIcon.defaultOptions.popupAnchor;
		DefaultIcon.defaultOptions.popupAnchor = [0, 0];
		onTestFinished(() => {
			Popup.defaultOptions.autoPan = autoPanBefore;
			DefaultIcon.defaultOptions.popupAnchor = popupAnchorBefore;
		});

		const icon = new DivIcon({popupAnchor: offset});
		const marker1 = new Marker(latlng);
		const marker2 = new Marker(latlng, {icon});

		marker1.bindPopup('Popup').addTo(map);
		marker1.openPopup();
		const defaultLeft = DomUtil.getPosition(marker1._popup._container).x;
		const defaultTop = DomUtil.getPosition(marker1._popup._container).y;
		marker2.bindPopup('Popup').addTo(map);
		marker2.openPopup();
		let offsetLeft = DomUtil.getPosition(marker2._popup._container).x;
		let offsetTop = DomUtil.getPosition(marker2._popup._container).y;
		expect(offsetLeft - offset.x).to.eql(defaultLeft);
		expect(offsetTop - offset.y).to.eql(defaultTop);

		// Now retry passing a popup instance to bindPopup
		marker2.bindPopup(new Popup());
		marker2.openPopup();
		offsetLeft = DomUtil.getPosition(marker2._popup._container).x;
		offsetTop = DomUtil.getPosition(marker2._popup._container).y;
		expect(offsetLeft - offset.x).to.eql(defaultLeft);
		expect(offsetTop - offset.y).to.eql(defaultTop);
	});

	it('prevents an underlying map click for Layer', () => {
		const layer = new Polygon([center, [55.9, 37.7], [56.0, 37.8]]).addTo(map);
		layer.bindPopup('layer popup');

		let mapClicked = false;
		map.on('click', (e) => {
			mapClicked = true;
			new Popup()
				.setLatLng(e.latlng)
				.setContent('map popup')
				.openOn(map);
		});

		expect(map.hasLayer(layer._popup)).to.be.false;
		UIEventSimulator.fire('click', layer._path);
		expect(mapClicked).to.be.false;
		expect(map.hasLayer(layer._popup)).to.be.true;
	});


	it('toggles a popup with Enter when marker has focus', () => {
		const layer = new Marker(center).addTo(map);
		layer.bindPopup('layer popup');

		UIEventSimulator.fire('keydown', layer._icon, {key: 'Enter'});
		expect(map.hasLayer(layer._popup)).to.be.true;

		UIEventSimulator.fire('keydown', layer._icon, {key: 'Enter'});
		expect(map.hasLayer(layer._popup)).to.be.false;
	});

	it('opens a popup once with Enter on a button inside a DivIcon', () => {
		const layer = new Marker(center, {icon: new DivIcon({html: '<button>open</button>'})}).addTo(map);
		layer.bindPopup('layer popup');

		const button = layer._icon.querySelector('button');
		// browsers click a focused button natively after keydown
		UIEventSimulator.fire('keydown', button, {key: 'Enter'});
		UIEventSimulator.fire('keypress', button, {key: 'Enter', code: 'Enter'});
		UIEventSimulator.fire('click', button);

		expect(map.hasLayer(layer._popup)).to.be.true;
	});


	it('can change popup content with a click on removed DOM', () => {
		const popup = new Popup()
			.setLatLng(center)
			.setContent('<p onclick="this.parentNode.innerHTML = \'changed\'">initial</p>')
			.openOn(map);


		UIEventSimulator.fire('click', popup._container.querySelector('p'));

		expect(popup._container.innerHTML).to.not.contain('initial');
		expect(popup._container.innerHTML).to.contain('changed');
		expect(map.hasLayer(popup)).to.be.true;
	});

	describe('aria-expanded on the source', () => {
		it('reflects the popup state on a marker', () => {
			const marker = new Marker(center).bindPopup('Null Island').addTo(map);
			const icon = marker._icon;
			expect(icon.getAttribute('aria-expanded')).to.equal('false');
			expect(icon.hasAttribute('aria-controls')).to.be.false;

			marker.openPopup();
			expect(icon.getAttribute('aria-expanded')).to.equal('true');
			expect(icon.getAttribute('aria-controls')).to.equal(marker.getPopup().getElement().id);
			expect(document.getElementById(icon.getAttribute('aria-controls'))).to.equal(marker.getPopup().getElement());

			marker.closePopup();
			expect(icon.getAttribute('aria-expanded')).to.equal('false');
			expect(icon.hasAttribute('aria-controls')).to.be.false;
		});

		it('is set when binding to a marker already on the map', () => {
			const marker = new Marker(center).addTo(map);
			expect(marker._icon.hasAttribute('aria-expanded')).to.be.false;
			marker.bindPopup('Null Island');
			expect(marker._icon.getAttribute('aria-expanded')).to.equal('false');
		});

		it('is removed on unbind', () => {
			const marker = new Marker(center).bindPopup('Null Island').addTo(map);
			marker.unbindPopup();
			expect(marker._icon.hasAttribute('aria-expanded')).to.be.false;
		});

		it('survives an icon change while open', () => {
			const marker = new Marker(center).bindPopup('Null Island').addTo(map);
			marker.openPopup();
			marker.setIcon(new DivIcon());
			expect(marker._icon.getAttribute('aria-expanded')).to.equal('true');
		});

		it('is not set on non-button markers', () => {
			const marker = new Marker(center, {interactive: false}).bindPopup('Null Island').addTo(map);
			marker.openPopup();
			expect(marker._icon.hasAttribute('aria-expanded')).to.be.false;
		});

		it('moves between markers of a group', () => {
			const a = new Marker(center), b = new Marker(center);
			new FeatureGroup([a, b]).bindPopup('Null Island').addTo(map);

			UIEventSimulator.fire('click', a._icon);
			expect(a._icon.getAttribute('aria-expanded')).to.equal('true');
			UIEventSimulator.fire('click', b._icon);
			expect(a._icon.getAttribute('aria-expanded')).to.equal('false');
			expect(b._icon.getAttribute('aria-expanded')).to.equal('true');
		});
	});

	describe('focus on open', () => {
		it('moves focus into the popup when its marker is activated with the keyboard', () => {
			const marker = new Marker(center).bindPopup('Null <a href="#">Island</a>').addTo(map);

			marker._icon.focus();
			UIEventSimulator.fire('keydown', marker._icon, {key: 'Enter'});

			expect(marker.isPopupOpen()).to.be.true;
			expect(document.activeElement).to.equal(marker.getPopup().getElement().querySelector('a[href="#"]'));
		});

		it('skips hidden and disabled fields when focusing a popup form', () => {
			const marker = new Marker(center).bindPopup(
				'<form><input type="hidden"><button disabled>Save</button><input type="text"></form>'
			).addTo(map);

			marker._icon.focus();
			UIEventSimulator.fire('keydown', marker._icon, {key: 'Enter'});

			expect(document.activeElement).to.equal(marker.getPopup().getElement().querySelector('input[type=text]'));
		});

		it('moves focus into a popup bound to a group of markers', () => {
			const marker = new Marker(center);
			new FeatureGroup([marker]).bindPopup('Null Island').addTo(map);

			marker._icon.focus();
			UIEventSimulator.fire('keydown', marker._icon, {key: ' '});

			expect(document.activeElement).to.equal(map._popup._closeButton);
		});

		it('leaves focus on the marker when the popup is opened with a click', () => {
			const marker = new Marker(center).bindPopup('Null Island').addTo(map);

			marker._icon.focus();
			UIEventSimulator.fire('click', marker._icon);

			expect(marker.isPopupOpen()).to.be.true;
			expect(document.activeElement).to.equal(marker._icon);
		});

		it('leaves focus on the marker when a keypress closes the popup', () => {
			const marker = new Marker(center).bindPopup('Null Island').addTo(map).openPopup();

			marker._icon.focus();
			UIEventSimulator.fire('keydown', marker._icon, {key: 'Enter'});

			expect(marker.isPopupOpen()).to.be.false;
			expect(document.activeElement).to.equal(marker._icon);
		});
	});

	describe('focus on close', () => {
		it('moves focus to the marker when the close button is clicked', () => {
			const marker = new Marker(center).bindPopup('Null Island').addTo(map);
			marker.openPopup();

			const button = marker.getPopup()._closeButton;
			button.focus();
			UIEventSimulator.fire('click', button);

			expect(marker.isPopupOpen()).to.be.false;
			expect(document.activeElement).to.equal(marker._icon);
		});

		it('moves focus to the map when closing a popup without a focusable source', () => {
			const popup = new Popup().setLatLng(center).setContent('Null Island').openOn(map);

			popup._closeButton.focus();
			UIEventSimulator.fire('click', popup._closeButton);

			expect(popup.isOpen()).to.be.false;
			expect(document.activeElement).to.equal(container);
		});

		it('leaves focus alone when it is outside the popup', () => {
			const marker = new Marker(center).bindPopup('Null Island').addTo(map);
			const input = document.createElement('input');
			document.body.append(input);
			marker.openPopup();

			input.focus();
			marker.closePopup();

			expect(document.activeElement).to.equal(input);
			input.remove();
		});
	});

	describe('autoPan option should pan popup into visibility', () => {
		// Helper function which calculates the offset of the map-container & popup-container in pixel
		function getPopupOffset(map, popup) {
			const mapOffset = map._container.getBoundingClientRect().top;
			const popupOffset = popup._container.getBoundingClientRect().top;
			return popupOffset - mapOffset;
		}

		it('should not pan map to show popup content if autoPan is disabled', (done) => {
			map.on('popupopen', (e) => {
				const popupTopOffset = getPopupOffset(map, e.popup);
				expect(popupTopOffset).to.be.below(0, 'The upper edge of the popup should not be visible');
				done();
			});
			map.openPopup('<div style="height: 400px;"></div>', [58.4, 37.6], {
				autoPan: false
			});
		});

		it('should pan map to show popup content if autoPan is enabled', (done) => {
			map.on('popupopen', (e) => {
				const popupTopOffset = getPopupOffset(map, e.popup);
				expect(popupTopOffset).to.equal(10, 'The upper edge of the popup have a padding of 10');
				done();
			});
			map.openPopup('<div style="height: 400px;"></div>', [58.4, 37.6], {
				autoPan: true,
				autoPanPadding: new Point(10, 10)
			});
		});

		it('should pan map to show popup content if autoPan is enabled even when animating', (done) => {
			map.on('popupopen', (e) => {
				const popupTopOffset = getPopupOffset(map, e.popup);
				expect(popupTopOffset).to.equal(10);
				done();
			});

			map.panTo([55.8, 40.7], {
				animate: true,
				duration: 1
			});

			map.openPopup('<div style="height: 400px;"></div>', [58.4, 37.6], {
				autoPan: true,
				autoPanPadding: new Point(10, 10)
			});
		});

		it('does not cut short a pan started right after opening the popup', async () => {
			const latlng = map.containerPointToLatLng([300, 250]);
			const marker = new Marker(latlng).addTo(map).bindPopup('Popup');

			marker.openPopup();
			map.panTo(latlng, {animate: true, duration: 0.1});

			await new Promise((resolve) => { map.once('moveend', resolve); });

			expect(map.latLngToContainerPoint(latlng).distanceTo(map.getSize().divideBy(2))).to.be.at.most(1);
		});

		it('does not cut short a running pan that brings the popup into view', async () => {
			const latlng = map.containerPointToLatLng([300, 250]);
			const marker = new Marker(latlng).addTo(map).bindPopup('Popup');

			map.panTo(latlng, {animate: true, duration: 0.1});
			marker.openPopup();

			await new Promise((resolve) => { map.once('moveend', resolve); });

			expect(map.latLngToContainerPoint(latlng).distanceTo(map.getSize().divideBy(2))).to.be.at.most(1);
		});

		it('pans to a popup that would be out of view at the end of the current pan', async () => {
			map.panBy([150, 0], {animate: true, duration: 0.1});
			const popup = new Popup(map.containerPointToLatLng([150, 250]), {
				content: '<div style="width: 100px;"></div>',
				autoPanPadding: [10, 10]
			}).openOn(map);

			await new Promise((resolve) => { setTimeout(resolve, 500); });

			const left = popup.getElement().getBoundingClientRect().left - map.getContainer().getBoundingClientRect().left;
			expect(left).to.be.closeTo(10, 1);
		});

		it('pans to a popup that would be out of view at the end of a pan limited by maxBounds', async () => {
			const latlng = map.containerPointToLatLng([60, 250]);
			map.setMaxBounds([map.containerPointToLatLng([-200, 600]), map.containerPointToLatLng([500, -200])]);
			map.panBy([300, 0], {animate: true, duration: 0.1});
			const popup = new Popup(latlng, {
				content: '<div style="width: 100px;"></div>',
				autoPanPadding: [10, 10]
			}).openOn(map);

			await new Promise((resolve) => { setTimeout(resolve, 500); });

			const left = popup.getElement().getBoundingClientRect().left - map.getContainer().getBoundingClientRect().left;
			expect(left).to.be.closeTo(10, 1);
		});

		it('does not throw if stopping the current pan removes the popup', () => {
			const marker = new Marker(center).addTo(map);
			marker.bindPopup('Popup').openPopup();
			const popup = marker.getPopup();

			map.panBy([300, 0], {animate: true, duration: 1});
			// e.g. a clustering plugin removing markers that left the view
			map.once('moveend', () => marker.remove());

			expect(() => popup.update()).to.not.throw();
			expect(map.hasLayer(popup)).to.be.false;
		});
	});

	it('opens popup with passed latlng position while initializing', () => {
		const popup = new Popup(center)
			.openOn(map);
		expect(map.hasLayer(popup)).to.be.true;
	});

	it('opens popup with passed latlng and options position while initializing', () => {
		const popup = new Popup(center, {className: 'testClass'})
			.addTo(map);
		expect(map.hasLayer(popup)).to.be.true;
		expect(popup.getElement().classList.contains('testClass')).to.be.true;
	});

	it('adds popup with passed content in options while initializing', () => {
		const popup = new Popup(center, {content: 'Test'})
			.addTo(map);
		expect(map.hasLayer(popup)).to.be.true;
		expect(popup.getContent()).to.equal('Test');
	});

	describe('maxHeight option', () => {
		it('makes content taller than maxHeight scrollable', async () => {
			const popup = new Popup(center, {maxHeight: 100, content: '<div style="height: 300px;"></div>'})
				.openOn(map);
			const content = popup.getElement().querySelector('.leaflet-popup-content');

			// let the resize observer run
			await new Promise((resolve) => { requestAnimationFrame(() => requestAnimationFrame(resolve)); });

			expect(content.offsetHeight).to.equal(100);
			expect(content.classList.contains('leaflet-popup-scrolled')).to.be.true;
		});

		it('shrinks when a child gets shorter without setContent', async () => {
			const child = document.createElement('div');
			child.style.cssText = 'width: 80px; height: 200px';
			const popup = new Popup(center, {maxHeight: 100, content: child}).openOn(map);
			const content = popup.getElement().querySelector('.leaflet-popup-content');

			// Wait until the observer has measured the capped height.
			await new Promise((resolve) => { requestAnimationFrame(() => requestAnimationFrame(resolve)); });
			expect(content.offsetHeight).to.equal(100);

			child.style.height = '20px';
			await new Promise((resolve) => { requestAnimationFrame(() => requestAnimationFrame(resolve)); });
			expect(content.offsetHeight).to.equal(20);
			expect(content.classList.contains('leaflet-popup-scrolled')).to.be.false;
		});

		it('updates the height when the content changes', () => {
			const popup = new Popup(center, {maxHeight: 100, content: '<div style="height: 20px;"></div>'})
				.openOn(map);
			const content = popup.getElement().querySelector('.leaflet-popup-content');

			popup.setContent('<div style="height: 300px;"></div>');
			expect(content.offsetHeight).to.equal(100);
			expect(content.classList.contains('leaflet-popup-scrolled')).to.be.true;

			popup.setContent('<div style="height: 20px;"></div>');
			expect(content.offsetHeight).to.equal(20);
			expect(content.classList.contains('leaflet-popup-scrolled')).to.be.false;
		});
	});

	describe('Map#openPopup', () => {
		it('adds the popup layer to the map', () => {
			const popup = new Popup()
				.setLatLng(center);
			map.openPopup(popup);
			expect(map.hasLayer(popup)).to.be.true;
		});

		it('sets popup location', () => {
			const popup = new Popup();
			map.openPopup(popup, center);
			expect(popup.getLatLng()).to.be.nearLatLng([55.8, 37.6]);
		});

		it('creates a popup from content', () => {
			map.openPopup('<h2>Hello World</h2>', center);
			expect(map._popup).to.be.instanceOf(Popup);
			expect(map._popup.getContent()).to.eql('<h2>Hello World</h2>');
		});

		it('closes existing popup', () => {
			const p1 = new Popup().setLatLng(center);
			const p2 = new Popup().setLatLng(center);
			map.openPopup(p1);
			map.openPopup(p2);
			expect(map.hasLayer(p1)).to.be.false;
		});

		it('does not close existing popup with autoClose: false option', () => {
			const p1 = new Popup({autoClose: false}).setLatLng(center);
			const p2 = new Popup().setLatLng(center);
			map.openPopup(p1);
			map.openPopup(p2);
			expect(map.hasLayer(p1)).to.be.true;
			expect(map.hasLayer(p2)).to.be.true;
		});

		it('should not be closen when dragging map', async () => {
			container.style.position = 'absolute';
			container.style.left = 0;
			container.style.top = 0;
			container.style.zIndex = 10000;

			const coords = map._container.getBoundingClientRect();
			const spy = sinon.spy();
			const p = new Popup().setLatLng(center);
			map.openPopup(p);
			expect(map.hasLayer(p)).to.be.true;
			map.on('drag', spy);
			await new Finger().moveTo(coords.left + 100, coords.top + 100).down().moveBy(10, 10).up();

			expect(spy.called).to.be.true;
			expect(map.hasLayer(p)).to.be.true;
		});

		it('moves the map over a short distance to the popup if it is not in the view (keepInView)', (done) => {
			container.style.position = 'absolute';
			container.style.left = 0;
			container.style.top = 0;
			container.style.zIndex = 10000;

			const spy = sinon.spy();
			map.on('autopanstart', spy);

			// Short hop to the edge of the map (at time of writing, will trigger an animated pan)
			const p = new Popup({keepInView: true}).setContent('Popup').setLatLng(map.getBounds()._northEast);
			map.once('moveend', () => {
				expect(spy.callCount).to.equal(1);
				expect(map.getBounds().contains(p.getLatLng())).to.be.true;
				done();
			});
			map.openPopup(p);
		});

		it('moves the map over a long distance to the popup if it is not in the view (keepInView)', (done) => {
			container.style.position = 'absolute';
			container.style.left = 0;
			container.style.top = 0;
			container.style.zIndex = 10000;

			const spy = sinon.spy();
			map.on('autopanstart', spy);

			// Long hop (at time of writing, will trigger a view reset)
			const p = new Popup({keepInView: true}).setContent('Popup').setLatLng([center[0], center[1] + 50]);
			map.once('moveend', () => {
				expect(spy.callCount).to.equal(1);
				expect(map.getBounds().contains(p.getLatLng())).to.be.true;
				done();
			});
			map.openPopup(p);
		});

		it('moves on setLatLng after initial autopan', (done) => {
			const p = new Popup().setContent('Popup').setLatLng(map.getBounds().getNorthEast());

			map.once('moveend', () => {
				map.once('moveend', () => {
					expect(map.getBounds().contains(p.getLatLng())).to.be.true;
					done();
				});

				p.setLatLng(map.getBounds().getNorthEast());
			});

			map.openPopup(p);
		});

		it('shows the popup at the correct location when multiple markers are registered', () => {
			const popup = new Popup();
			const marker1 = new Marker([86, 32]).bindPopup(popup).addTo(map);
			const marker2 = new Marker([26.3, 83.9]).bindPopup(popup).addTo(map);

			expect(popup.getLatLng()).to.equal(undefined);

			marker1.openPopup();
			expect(popup.getLatLng()).to.be.nearLatLng([86, 32]);

			marker2.openPopup();
			expect(popup.getLatLng()).to.be.nearLatLng([26.3, 83.9]);
		});
	});

	describe('Layer#_popup', () => {
		let marker;

		beforeEach(() => {
			marker = new Marker([55.8, 37.6]).addTo(map);
		});

		it('only adds a popup to the map when opened', () => {
			marker.bindPopup('new layer');
			expect(map.hasLayer(marker.getPopup())).to.be.false;
			marker.openPopup();
			expect(map.hasLayer(marker.getPopup())).to.be.true;
		});

		it('keeps an open popup on the map when it\'s unbound from the layer', () => {
			marker.bindPopup('new layer').openPopup();
			const popup = marker.getPopup();
			marker.unbindPopup();
			expect(map.hasLayer(popup)).to.be.true;
		});

		it('should not give an error when the marker has no popup', () => {
			expect(() => {
				marker.isPopupOpen();
			}).to.not.throw();
			expect(marker.isPopupOpen()).to.be.false;
		});

		it('should show a popup as closed if it\'s never opened', () => {
			marker.bindPopup('new layer');
			expect(marker.isPopupOpen()).to.be.false;
		});

		it('should show a popup as open if it\'s opened', () => {
			marker.bindPopup('new layer').openPopup();
			expect(marker.isPopupOpen()).to.be.true;
		});

		it('should show a popup as closed if it\'s opened and closed', () => {
			marker.bindPopup('new layer').openPopup().closePopup();
			expect(marker.isPopupOpen()).to.be.false;
		});

		it('should show the popup as closed if it\'s unbound', () => {
			marker.bindPopup('new layer').openPopup().unbindPopup();
			expect(() => {
				marker.isPopupOpen();
			}).to.not.throw();
			expect(marker.isPopupOpen()).to.be.false;
		});

		it('does not throw if popup is immediately closed', () => {
			map.on('popupopen', () => {
				marker.closePopup();
			});

			expect(() => {
				marker.bindPopup('new layer').openPopup();
			}).to.not.throw();
			expect(marker.isPopupOpen()).to.be.false;
		});

		it('does not close popup when clicking on it\'s tip', () => {
			container.style.position = 'absolute';
			container.style.top = '0';
			container.style.left = '0';
			const popup = new Popup().setLatLng(map.getCenter())
				.openOn(map);

			const point = map.latLngToContainerPoint(map.getCenter());
			point.y -= 2; // move mouse into the popup-tip
			const el = document.elementFromPoint(point.x, point.y);
			expect(el).to.equal(popup._tip);

			UIEventSimulator.fire('click', el, {
				clientX: point.x,
				clientY: point.y
			});
			expect(popup.isOpen()).to.be.true;
		});

		it('does not open for empty FeatureGroup', () => {
			const popup = new Popup();
			new FeatureGroup([])
				.addTo(map)
				.bindPopup(popup)
				.openPopup();

			expect(map.hasLayer(popup)).to.be.false;
		});

		it('does not open on toggle for empty FeatureGroup', () => {
			const popup = new Popup();
			new FeatureGroup([])
				.addTo(map)
				.bindPopup(popup)
				.togglePopup();

			expect(map.hasLayer(popup)).to.be.false;
		});

		it('does not open on toggle when the layer is not on the map', () => {
			marker.bindPopup('new layer').remove();
			marker.togglePopup();

			expect(marker.isPopupOpen()).to.be.false;
		});

		it('uses only visible layers of FeatureGroup for popup content source', () => {
			const marker1 = new Marker([1, 1]);
			const marker2 = new Marker([2, 2]);
			const marker3 = new Marker([3, 3]);
			const popup = new Popup();
			const group = new FeatureGroup([marker1, marker2, marker3])
				.bindPopup(popup)
				.addTo(map);

			marker1.remove();
			marker3.remove();
			group.openPopup();

			expect(map.hasLayer(popup)).to.be.true;
			expect(popup._source).to.equal(marker2);
		});
	});
});
