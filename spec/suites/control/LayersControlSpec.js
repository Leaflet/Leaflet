import {LayerGroup, LayersControl, LeafletMap, Marker, TileLayer, Util} from 'leaflet';
import sinon from 'sinon';
import {userEvent} from 'vitest/browser';
import UIEventSimulator from 'ui-event-simulator';
import {createContainer, removeMapContainer} from '../SpecHelper.js';

describe('LayersControl', () => {
	let container, map;

	beforeEach(() => {
		container = createContainer();
		map = new LeafletMap(container);

		map.setView([0, 0], 14);
	});

	afterEach(() => {
		removeMapContainer(map, container);
	});

	describe('baselayerchange event', () => {
		it('is fired on input that changes the base layer', () => {
			const baseLayers = {'Layer 1': new TileLayer(''), 'Layer 2': new TileLayer('')},
			layers = new LayersControl(baseLayers).addTo(map).expand(),
			spy = sinon.spy();

			map.on('baselayerchange', spy);
			UIEventSimulator.fire('click', layers._baseLayersList.getElementsByTagName('input')[0]);
			expect(spy.called).to.be.true;
			expect(spy.args[0][0].name).to.equal('Layer 1');
			expect(spy.args[0][0].layer).to.equal(baseLayers['Layer 1']);
			UIEventSimulator.fire('click', layers._baseLayersList.getElementsByTagName('input')[1]);
			expect(spy.calledTwice).to.be.true;
			expect(spy.args[1][0].name).to.equal('Layer 2');
			expect(spy.args[1][0].layer).to.equal(baseLayers['Layer 2']);
		});

		it('works after removing and re-adding the LayersControl to the map', () => {
			const baseLayers = {'Layer 1': new TileLayer(''), 'Layer 2': new TileLayer('')},
			layers = new LayersControl(baseLayers).addTo(map),
			spy = sinon.spy();

			map.on('baselayerchange', spy);

			map.removeControl(layers);
			map.addControl(layers);
			layers.expand();

			UIEventSimulator.fire('click', layers._baseLayersList.getElementsByTagName('input')[0]);
			expect(spy.called).to.be.true;
			expect(spy.args[0][0].name).to.equal('Layer 1');
			expect(spy.args[0][0].layer).to.equal(baseLayers['Layer 1']);
			UIEventSimulator.fire('click', layers._baseLayersList.getElementsByTagName('input')[1]);
			expect(spy.calledTwice).to.be.true;
			expect(spy.args[1][0].name).to.equal('Layer 2');
			expect(spy.args[1][0].layer).to.equal(baseLayers['Layer 2']);
		});

		it('is not fired on input that doesn\'t change the base layer', () => {
			const overlays = {'Marker 1': new Marker([0, 0]), 'Marker 2': new Marker([0, 0])},
			layers = new LayersControl({}, overlays).addTo(map).expand(),
			spy = sinon.spy();

			map.on('baselayerchange', spy);
			UIEventSimulator.fire('click', layers._overlaysList.getElementsByTagName('input')[0]);

			expect(spy.called).to.be.false;
		});
	});

	describe('overlayremove event', () => {
		it('respects a layer removed from within the handler (#9747)', () => {
			const overlays = {'Layer 1': new Marker([0, 0]), 'Layer 2': new Marker([0, 0])};
			map.addLayer(overlays['Layer 1']).addLayer(overlays['Layer 2']);
			const layers = new LayersControl({}, overlays).addTo(map).expand(),
			inputs = layers._overlaysList.getElementsByTagName('input');

			expect(inputs[0].checked).to.be.true;
			expect(inputs[1].checked).to.be.true;

			map.on('overlayremove', (e) => {
				if (e.layer === overlays['Layer 1']) {
					map.removeLayer(overlays['Layer 2']);
				}
			});

			UIEventSimulator.fire('click', inputs[0]);

			expect(map.hasLayer(overlays['Layer 1'])).to.be.false;
			expect(map.hasLayer(overlays['Layer 2'])).to.be.false;
			// the control is rebuilt from the map state, so the handler-removed layer gets unchecked
			expect(layers._overlaysList.getElementsByTagName('input')[1].checked).to.be.false;
		});

		it('keeps a layer re-added from within the handler (#9747)', () => {
			const overlays = {'Layer 1': new Marker([0, 0])};
			map.addLayer(overlays['Layer 1']);
			const layers = new LayersControl({}, overlays).addTo(map).expand();

			map.on('overlayremove', (e) => {
				if (e.layer === overlays['Layer 1']) {
					map.addLayer(overlays['Layer 1']);
				}
			});

			UIEventSimulator.fire('click', layers._overlaysList.getElementsByTagName('input')[0]);

			expect(map.hasLayer(overlays['Layer 1'])).to.be.true;
			expect(layers._overlaysList.getElementsByTagName('input')[0].checked).to.be.true;
		});
	});

	describe('updates', () => {
		it('when an included layer is added or removed from the map', () => {
			const baseLayer = new TileLayer(),
			overlay = new Marker([0, 0]),
			layers = new LayersControl({'Base': baseLayer}, {'Overlay': overlay}).addTo(map);

			const spy = sinon.spy(layers, '_update');

			map.addLayer(overlay);
			map.removeLayer(overlay);

			expect(spy.called).to.be.true;
			expect(spy.callCount).to.eql(2);
		});

		it('when an included layer is added or removed from the map, it\'s (un)checked', () => {
			const baseLayer = new TileLayer(),
			overlay = new Marker([0, 0]);
			new LayersControl({'Baselayer': baseLayer}, {'Overlay': overlay}).addTo(map).expand();

			function isChecked() {
				return !!(map._container.querySelector('.leaflet-control-layers-overlays input').checked);
			}

			expect(isChecked()).to.be.false;
			map.addLayer(overlay);
			expect(isChecked()).to.be.true;
			map.removeLayer(overlay);
			expect(isChecked()).to.be.false;
		});

		it('keeps focus and syncs repeated overlays after a click and a programmatic change', () => {
			const overlay = new LayerGroup(),
			layers = new LayersControl(null, {Other: new LayerGroup(), One: overlay, Two: overlay}).addTo(map).expand(),
			[other, one, two] = layers._overlaysList.querySelectorAll('input');

			one.click();
			other.focus();
			overlay.remove();
			expect(document.activeElement).to.equal(other);
			expect(one.checked).to.be.false;

			overlay.addTo(map);
			expect(one.checked).to.be.true;
			expect(one.defaultChecked).to.be.true;
			expect(two.checked).to.be.true;
		});

		it('updates the existing radio buttons before firing baselayerchange', () => {
			const a = new LayerGroup().addTo(map), b = new LayerGroup(),
			layers = new LayersControl({A: a, B: b}, null, {collapsed: false}).addTo(map),
			[first, second] = layers._baseLayersList.querySelectorAll('input');

			let checked;
			map.on('baselayerchange', () => {
				checked = [first.checked, second.checked];
			});
			a.remove();
			b.addTo(map);
			expect(checked).to.eql([false, true]);
		});

		it('honors a change to hideSingleBase on the next layer update', () => {
			const overlay = new LayerGroup(),
			layers = new LayersControl({Base: new LayerGroup()}, {Overlay: overlay}).addTo(map).expand();

			Util.setOptions(layers, {hideSingleBase: true});
			overlay.addTo(map);
			expect(layers._baseLayersList.style.display).to.equal('none');
			expect(layers._separator.style.display).to.equal('none');
		});

		it('not when a non-included layer is added or removed', () => {
			const baseLayer = new TileLayer(),
			overlay = new Marker([0, 0]),
			layers = new LayersControl({'Base': baseLayer}).addTo(map);

			const spy = sinon.spy(layers, '_update');

			map.addLayer(overlay);
			map.removeLayer(overlay);

			expect(spy.called).to.be.false;
		});

		it('updates when an included layer is removed from the control', () => {
			const baseLayer = new TileLayer(),
			overlay = new Marker([0, 0]),
			layers = new LayersControl({'Base': baseLayer}, {'Overlay': overlay}).addTo(map).expand();

			layers.removeLayer(overlay);
			expect(map._container.querySelector('.leaflet-control-layers-overlays').children.length)
				.to.be.equal(0);
		});

		describe('when layers change while collapsed (#10266)', () => {
			const names = list => Array.from(list.querySelectorAll('label span span'), el => el.innerHTML.trim());

			it('defers rebuilding the list until expanded', () => {
				const overlay = new Marker([0, 0]).addTo(map),
				layers = new LayersControl().addTo(map),
				spy = sinon.spy(layers, '_addItem');

				layers.addOverlay(new Marker([0, 0]), 'One');
				layers.addOverlay(overlay, 'Two');
				expect(spy.called).to.be.false;

				layers.expand();
				expect(spy.callCount).to.equal(2);
				expect(names(layers._overlaysList)).to.eql(['One', 'Two']);
				const inputs = layers._overlaysList.getElementsByTagName('input');
				expect(inputs[0].checked).to.be.false;
				expect(inputs[1].checked).to.be.true;
			});

			it('rebuilds the list on expand only once', () => {
				const layers = new LayersControl().addTo(map);
				layers.addOverlay(new Marker([0, 0]), 'One');
				layers.expand();

				const spy = sinon.spy(layers, '_update');
				layers.collapse();
				layers.expand();
				expect(spy.called).to.be.false;
			});

			it('updates the list right away when expanded', () => {
				const layers = new LayersControl().addTo(map).expand();

				layers.addOverlay(new Marker([0, 0]), 'One');
				expect(names(layers._overlaysList)).to.eql(['One']);
			});

			it('updates the list right away when collapsed: false', () => {
				const layers = new LayersControl(null, null, {collapsed: false}).addTo(map);

				layers.addBaseLayer(new TileLayer(''), 'Base');
				layers.addOverlay(new Marker([0, 0]), 'One');
				expect(names(layers._baseLayersList)).to.eql(['Base']);
				expect(names(layers._overlaysList)).to.eql(['One']);
				expect(layers._separator.style.display).to.equal('');
			});

			it('keeps sorting, the separator and hideSingleBase', () => {
				const layers = new LayersControl(null, null, {sortLayers: true, hideSingleBase: true}).addTo(map);

				layers.addBaseLayer(new TileLayer(''), 'Base');
				layers.addOverlay(new Marker([0, 0]), 'C');
				layers.addOverlay(new Marker([0, 0]), 'A');
				layers.addOverlay(new Marker([0, 0]), 'B');
				layers.expand();

				expect(names(layers._overlaysList)).to.eql(['A', 'B', 'C']);
				expect(layers._baseLayersList.style.display).to.equal('none');
				expect(layers._separator.style.display).to.equal('none');
			});

			it('disables layers out of the zoom range once expanded', () => {
				const layers = new LayersControl().addTo(map);

				layers.addOverlay(new Marker([0, 0], {minZoom: 18}), 'Hidden');
				layers.addOverlay(new Marker([0, 0]), 'Shown');
				layers.expand();

				const inputs = layers._overlaysList.getElementsByTagName('input');
				expect(inputs[0].disabled).to.be.true;
				expect(inputs[1].disabled).to.be.false;
			});

			it('defers rebuilding when a listed layer is added to or removed from the map', () => {
				const overlay = new Marker([0, 0]),
				layers = new LayersControl().addTo(map),
				spy = sinon.spy(layers, '_addItem');

				layers.addOverlay(overlay, 'Overlay');
				overlay.addTo(map);
				overlay.remove();
				overlay.addTo(map);
				expect(spy.called).to.be.false;

				layers.expand();
				expect(spy.calledOnce).to.be.true;
				expect(layers._overlaysList.getElementsByTagName('input')[0].checked).to.be.true;
			});

			it('defers rebuilding when a layer is removed from the control', () => {
				const overlay = new Marker([0, 0]),
				layers = new LayersControl(null, {'Overlay': overlay}).addTo(map),
				spy = sinon.spy(layers, '_addItem');

				layers.addOverlay(new Marker([0, 0]), 'Pending');
				layers.removeLayer(overlay);
				expect(spy.called).to.be.false;

				layers.expand();
				expect(names(layers._overlaysList)).to.eql(['Pending']);
			});

			it('checks a pending layer when it is added to the map', () => {
				const overlay = new Marker([0, 0]),
				layers = new LayersControl().addTo(map);

				layers.addOverlay(overlay, 'Overlay');
				map.addLayer(overlay);
				layers.expand();
				expect(layers._overlaysList.getElementsByTagName('input')[0].checked).to.be.true;
			});

			it('lists pending layers after removing and re-adding the control', () => {
				const layers = new LayersControl().addTo(map);

				layers.addOverlay(new Marker([0, 0]), 'One');
				map.removeControl(layers);
				map.addControl(layers);
				layers.expand();
				expect(names(layers._overlaysList)).to.eql(['One']);
			});

			it('lets the keyboard expand the control and toggle a pending layer', async () => {
				const overlay = new Marker([0, 0]),
				layers = new LayersControl().addTo(map);
				layers.addOverlay(overlay, 'Overlay');

				layers._layersLink.focus();
				await userEvent.keyboard('{Enter}');
				expect(document.activeElement).to.equal(layers._section);

				// clicks are ignored for a tick after expanding, see `_expandSafely`
				await new Promise((resolve) => { setTimeout(resolve); });
				// focus directly: WebKit doesn't Tab to checkboxes by default
				const input = layers._overlaysList.getElementsByTagName('input')[0];
				input.focus();
				expect(document.activeElement).to.equal(input);

				await userEvent.keyboard(' ');
				expect(map.hasLayer(overlay)).to.be.true;
				expect(layers._overlaysList.getElementsByTagName('input')[0].checked).to.be.true;
			});
		});

		it('silently returns when trying to remove a non-existing layer from the control', () => {
			const layers = new LayersControl({'base': new TileLayer()}).addTo(map);

			expect(() => {
				layers.removeLayer(new Marker([0, 0]));
			}).to.not.throw();

			expect(layers._layers.length).to.be.equal(1);
		});

		it('having repeated layers works as expected', () => {
			const layerA = new TileLayer(''), layerB = new TileLayer(''),
			baseLayers = {'Layer 1': layerA, 'Layer 2': layerB, 'Layer 3': layerA},
			layers = new LayersControl(baseLayers).addTo(map).expand();

			function checkInputs(idx) {
				const inputs = map._container.querySelectorAll('.leaflet-control-layers-base input');
				for (let i = 0; i < inputs.length; i++) {
					expect(inputs[i].checked === (idx === i)).to.be.true;
				}
			}

			UIEventSimulator.fire('click', layers._baseLayersList.getElementsByTagName('input')[1]);
			checkInputs(1);
			expect(map._layers[Util.stamp(layerB)]).to.be.equal(layerB);
			expect(map._layers[Util.stamp(layerA)]).to.be.equal(undefined);
			UIEventSimulator.fire('click', layers._baseLayersList.getElementsByTagName('input')[0]);
			checkInputs(0);
			expect(map._layers[Util.stamp(layerA)]).to.be.equal(layerA);
			expect(map._layers[Util.stamp(layerB)]).to.be.equal(undefined);
			UIEventSimulator.fire('click', layers._baseLayersList.getElementsByTagName('input')[2]);
			checkInputs(2);
			expect(map._layers[Util.stamp(layerA)]).to.be.equal(layerA);
			expect(map._layers[Util.stamp(layerB)]).to.be.equal(undefined);
		});
	});

	describe('is removed cleanly', () => {
		it('and layers in the control can still be removed', () => {
			const baseLayer = new TileLayer('').addTo(map);
			const layersCtrl = new LayersControl({'Base': baseLayer}).addTo(map);
			map.removeControl(layersCtrl);

			expect(() => {
				map.removeLayer(baseLayer);
			}).to.not.throw();
		});

		it('and layers in the control can still be removed when added after removing control from map', () => {
			const baseLayer = new TileLayer('').addTo(map);
			const layersCtrl = new LayersControl().addTo(map);
			map.removeControl(layersCtrl);
			layersCtrl.addBaseLayer(baseLayer, 'Base');

			expect(() => {
				map.removeLayer(baseLayer);
			}).to.not.throw();
		});
	});

	describe('is created with an expand link', ()  => {
		it('when collapsed', () => {
			new LayersControl(null, null, {collapsed: true}).addTo(map);
			expect(map._container.querySelector('.leaflet-control-layers-toggle')).to.be.ok;
		});

		it('when not collapsed', () => {
			new LayersControl(null, null, {collapsed: false}).addTo(map);
			expect(map._container.querySelector('.leaflet-control-layers-toggle')).to.be.ok;
		});
	});

	it('labels the layers list', () => {
		new LayersControl().addTo(map);
		expect(map._container.querySelector('.leaflet-control-layers-list').getAttribute('aria-label')).to.equal('Layers');
	});

	it('uses a custom title', () => {
		new LayersControl(null, null, {title: 'Couches'}).addTo(map);
		expect(map._container.querySelector('.leaflet-control-layers-toggle').title).to.equal('Couches');
		expect(map._container.querySelector('.leaflet-control-layers-list').getAttribute('aria-label')).to.equal('Couches');
	});

	describe('collapse when collapsed: true', () => {
		it('expands on Space keydown when toggle is focused', () => {
			const layersCtrl = new LayersControl(null, null, {collapsed: true}).addTo(map);
			const toggle = layersCtrl._container.querySelector('.leaflet-control-layers-toggle');
			UIEventSimulator.fire('keydown', toggle, {key: ' '});
			expect(map._container.querySelector('.leaflet-control-layers-expanded')).to.be.ok;
		});

		it('expands on click', () => {
			const layersCtrl = new LayersControl(null, null, {collapsed: true}).addTo(map);
			const toggle = layersCtrl._container.querySelector('.leaflet-control-layers-toggle');
			UIEventSimulator.fire('click', toggle);
			expect(map._container.querySelector('.leaflet-control-layers-expanded')).to.be.ok;
		});

		it('expands when mouse is over', () => {
			const layersCtrl = new LayersControl(null, null, {collapsed: true}).addTo(map);
			UIEventSimulator.fire('pointerenter', layersCtrl._container, {pointerType: 'mouse'});
			expect(map._container.querySelector('.leaflet-control-layers-expanded')).to.be.ok;
		});

		it('collapses when mouse is out', () => {
			const layersCtrl = new LayersControl(null, null, {collapsed: true}).addTo(map);
			UIEventSimulator.fire('pointerenter', layersCtrl._container, {pointerType: 'mouse'});
			expect(map._container.querySelector('.leaflet-control-layers-expanded')).not.to.be.null;
			UIEventSimulator.fire('pointerleave', layersCtrl._container, {pointerType: 'mouse'});
			expect(map._container.querySelector('.leaflet-control-layers-expanded')).to.be.null;
		});

		it('does not collapse when touch pointer leaves', () => {
			const layersCtrl = new LayersControl(null, null, {collapsed: true}).addTo(map);
			UIEventSimulator.fire('pointerenter', layersCtrl._container, {pointerType: 'touch'});
			expect(map._container.querySelector('.leaflet-control-layers-expanded')).not.to.be.null;
			UIEventSimulator.fire('pointerleave', layersCtrl._container, {pointerType: 'touch'});
			expect(map._container.querySelector('.leaflet-control-layers-expanded')).not.to.be.null;
		});

		it('collapses when map is clicked', () => {
			const layersCtrl = new LayersControl(null, null, {collapsed: true}).addTo(map);
			UIEventSimulator.fire('pointerenter', layersCtrl._container, {pointerType: 'mouse'});
			expect(map._container.querySelector('.leaflet-control-layers-expanded')).not.to.be.null;
			UIEventSimulator.fire('click', map._container);
			expect(map._container.querySelector('.leaflet-control-layers-expanded')).to.be.null;
		});

		it('stops listening to map clicks when removed', () => {
			const layersCtrl = new LayersControl(null, null, {collapsed: true}).addTo(map);
			expect(map.listens('click', layersCtrl.collapse, layersCtrl)).to.be.true;
			layersCtrl.remove();
			expect(map.listens('click', layersCtrl.collapse, layersCtrl)).to.be.false;
		});

		it('should collapse with a delay', (done) => {
			const layersCtrl = new LayersControl(null, null, {collapsed: true, collapseDelay: 8}).addTo(map);
			UIEventSimulator.fire('pointerenter', layersCtrl._container, {pointerType: 'mouse'});
			expect(map._container.querySelector('.leaflet-control-layers-expanded')).not.to.be.null;
			UIEventSimulator.fire('click', map._container);
			expect(map._container.querySelector('.leaflet-control-layers-expanded')).to.be.ok;
			setTimeout(() => {
				expect(map._container.querySelector('.leaflet-control-layers-expanded')).to.be.ok;
			}, 5);
			setTimeout(() => {
				expect(map._container.querySelector('.leaflet-control-layers-expanded')).to.be.null;
				done();
			}, 10);
		});
	});

	describe('keyboard', () => {
		const isExpanded = control => control._container.classList.contains('leaflet-control-layers-expanded');
		const toggleOf = control => control._container.querySelector('.leaflet-control-layers-toggle');
		const escape = (el) => {
			const e = new KeyboardEvent('keydown', {key: 'Escape', bubbles: true, cancelable: true});
			el.dispatchEvent(e);
			return e;
		};
		const wait = ms => new Promise((resolve) => { setTimeout(resolve, ms); });

		it('moves focus to the list when the focused toggle is activated with Enter or Space', async () => {
			const overlay = new Marker([0, 0]);
			const control = new LayersControl(null, {'Marker': overlay}).addTo(map);
			const toggle = toggleOf(control);

			toggle.focus();
			await userEvent.keyboard('{Enter}');
			expect(isExpanded(control)).to.be.true;
			expect(document.activeElement).to.equal(control._section);

			escape(control._section);
			expect(document.activeElement).to.equal(toggle);

			await userEvent.keyboard(' ');
			expect(isExpanded(control)).to.be.true;
			expect(document.activeElement).to.equal(control._section);
			expect(map.hasLayer(overlay)).to.be.false;
		});

		it('does not move focus when the toggle is activated without focus', () => {
			const control = new LayersControl({'Layer 1': new TileLayer('')}).addTo(map);
			map._container.focus();

			toggleOf(control).click();

			expect(isExpanded(control)).to.be.true;
			expect(document.activeElement).to.equal(map._container);
		});

		it('collapses on Escape and moves focus to the toggle', () => {
			const control = new LayersControl({'Layer 1': new TileLayer(''), 'Layer 2': new TileLayer('')}).addTo(map).expand();
			const toggle = toggleOf(control);
			const input = control._baseLayersList.getElementsByTagName('input')[1];

			input.focus();
			expect(escape(input).defaultPrevented).to.be.true;
			expect(isExpanded(control)).to.be.false;
			expect(document.activeElement).to.equal(toggle);

			// nothing to close, so Escape is left to others
			expect(escape(toggle).defaultPrevented).to.be.false;
			expect(isExpanded(control)).to.be.false;
		});

		it('collapses on Escape without closing an open popup', () => {
			const control = new LayersControl({'Layer 1': new TileLayer('')}).addTo(map).expand();
			const input = control._baseLayersList.getElementsByTagName('input')[0];
			map.openPopup('Popup', map.getCenter());

			input.focus();
			escape(input);

			expect(isExpanded(control)).to.be.false;
			expect(map._popup.isOpen()).to.be.true;
		});

		it('collapses on Escape without waiting for collapseDelay', () => {
			const control = new LayersControl({'Layer 1': new TileLayer('')}, null, {collapseDelay: 1000}).addTo(map).expand();
			const input = control._baseLayersList.getElementsByTagName('input')[0];

			input.focus();
			escape(input);

			expect(isExpanded(control)).to.be.false;
			expect(document.activeElement).to.equal(toggleOf(control));
		});

		it('keeps a single delayed collapse, so that expanding cancels it', async () => {
			const control = new LayersControl({'Layer 1': new TileLayer('')}, null, {collapseDelay: 20}).addTo(map);

			UIEventSimulator.fire('pointerenter', control._container, {pointerType: 'mouse'});
			UIEventSimulator.fire('pointerleave', control._container, {pointerType: 'mouse'});
			UIEventSimulator.fire('click', map._container);
			UIEventSimulator.fire('pointerenter', control._container, {pointerType: 'mouse'});
			await wait(40);
			expect(isExpanded(control)).to.be.true;
		});

		it('does not collapse on Escape when collapsed: false', () => {
			const control = new LayersControl({'Layer 1': new TileLayer('')}, null, {collapsed: false}).addTo(map);
			const input = control._baseLayersList.getElementsByTagName('input')[0];

			input.focus();
			expect(escape(input).defaultPrevented).to.be.false;
			expect(isExpanded(control)).to.be.true;
			expect(document.activeElement).to.equal(input);
		});
	});

	describe('does not collapse when collapsed: false', () => {
		it('does not collapse when mouse enters or leaves', () => {
			const layersCtrl = new LayersControl(null, null, {collapsed: false}).addTo(map);
			expect(map._container.querySelector('.leaflet-control-layers-expanded')).not.to.be.null;
			UIEventSimulator.fire('pointerenter', layersCtrl._container, {pointerType: 'mouse'});
			expect(map._container.querySelector('.leaflet-control-layers-expanded')).not.to.be.null;
			UIEventSimulator.fire('pointerleave', layersCtrl._container, {pointerType: 'mouse'});
			expect(map._container.querySelector('.leaflet-control-layers-expanded')).not.to.be.null;
		});

		it('does not collapse when map is clicked', () => {
			new LayersControl(null, null, {collapsed: false}).addTo(map);
			expect(map._container.querySelector('.leaflet-control-layers-expanded')).to.be.ok;
			UIEventSimulator.fire('click', map._container);
			expect(map._container.querySelector('.leaflet-control-layers-expanded')).to.be.ok;
		});

		it('is scrollable if necessary when added on map', () => {
			const layersCtrl = new LayersControl(null, null, {collapsed: false});
			let i = 0;

			// Need to create a DIV with specified height and insert it into DOM, so that the browser
			// gives it an actual size.
			map.remove();
			container.style.height = container.style.width = '200px';
			map = new LeafletMap(container);

			for (; i < 20; i += 1) {
				// Default text size: 12px => 12 * 20 = 240px height (not even considering padding/margin).
				layersCtrl.addOverlay(new Marker([0, 0]), i);
			}

			layersCtrl.addTo(map);

			expect(container.clientHeight).to.be.greaterThan(0); // Make sure first that the map container has a height, otherwise this test is useless.
			expect(container.clientHeight).to.be.greaterThan(layersCtrl._container.clientHeight);
			expect(layersCtrl._section.classList.contains('leaflet-control-layers-scrollbar')).to.be.true;
		});

		it('becomes scrollable if necessary when too many layers are added while it is already on map', () => {
			const layersCtrl = new LayersControl(null, null, {collapsed: false});
			let i = 0;

			// Need to create a DIV with specified height and insert it into DOM, so that the browser
			// gives it an actual size.
			map.remove();
			container.style.height = container.style.width = '200px';
			map = new LeafletMap(container);

			layersCtrl.addTo(map);
			expect(layersCtrl._section.classList.contains('leaflet-control-layers-scrollbar')).to.be.false;

			for (; i < 20; i += 1) {
				// Default text size: 12px => 12 * 20 = 240px height (not even considering padding/margin).
				layersCtrl.addOverlay(new Marker([0, 0]), i);
			}

			expect(container.clientHeight).to.be.greaterThan(layersCtrl._container.clientHeight);
			expect(layersCtrl._section.classList.contains('leaflet-control-layers-scrollbar')).to.be.true;
		});
	});

	describe('autoZIndex', () => {
		it('keeps tile layers in control order when they are switched on in another order', () => {
			const lower = new TileLayer('');
			const upper = new TileLayer('');

			new LayersControl(null, {Lower: lower, Upper: upper}).addTo(map);

			map.addLayer(upper);
			map.addLayer(lower);

			expect(+lower._container.style.zIndex).to.be.lessThan(+upper._container.style.zIndex);
		});

		it('assigns zIndexes to layers inside a layer group', () => {
			const tileLayer = new TileLayer('');
			const group = new LayerGroup([new TileLayer('')]);

			new LayersControl(null, {Tiles: tileLayer, Group: group}).addTo(map);

			expect(tileLayer.options.zIndex).to.equal(1);
			expect(group.getLayers()[0].options.zIndex).to.equal(2);
		});

		it('does not assign zIndexes when it is false', () => {
			const first = new TileLayer('', {zIndex: 5});
			const second = new TileLayer('', {zIndex: 7});

			new LayersControl(null, {First: first, Second: second}, {autoZIndex: false}).addTo(map);

			expect(first.options.zIndex).to.equal(5);
			expect(second.options.zIndex).to.equal(7);
		});
	});

	describe('sortLayers', () => {
		it('keeps original order by default', () => {
			const baseLayerOne = new TileLayer('').addTo(map);
			const baseLayerTwo = new TileLayer('').addTo(map);
			const markerC = new Marker([0, 2]).addTo(map);
			const markerB = new Marker([0, 1]).addTo(map);
			const markerA = new Marker([0, 0]).addTo(map);

			new LayersControl({
				'Base One': baseLayerOne,
				'Base Two': baseLayerTwo
			}, {
				'Marker C': markerC,
				'Marker B': markerB,
				'Marker A': markerA
			}).addTo(map).expand();

			const elems = map.getContainer().querySelectorAll('div.leaflet-control-layers label span span');
			expect(elems[0].innerHTML.trim()).to.be.equal('Base One');
			expect(elems[1].innerHTML.trim()).to.be.equal('Base Two');
			expect(elems[2].innerHTML.trim()).to.be.equal('Marker C');
			expect(elems[3].innerHTML.trim()).to.be.equal('Marker B');
			expect(elems[4].innerHTML.trim()).to.be.equal('Marker A');
		});

		it('sorts alphabetically if no function is specified', () => {
			const baseLayerOne = new TileLayer('').addTo(map);
			const baseLayerTwo = new TileLayer('').addTo(map);
			const markerA = new Marker([0, 0]).addTo(map);
			const markerB = new Marker([0, 1]).addTo(map);
			const markerC = new Marker([0, 2]).addTo(map);

			new LayersControl({
				'Base Two': baseLayerTwo,
				'Base One': baseLayerOne
			}, {
				'Marker A': markerA,
				'Marker C': markerC,
				'Marker B': markerB
			}, {
				sortLayers: true
			}).addTo(map).expand();

			const elems = map.getContainer().querySelectorAll('div.leaflet-control-layers label span span');
			expect(elems[0].innerHTML.trim()).to.be.equal('Base One');
			expect(elems[1].innerHTML.trim()).to.be.equal('Base Two');
			expect(elems[2].innerHTML.trim()).to.be.equal('Marker A');
			expect(elems[3].innerHTML.trim()).to.be.equal('Marker B');
			expect(elems[4].innerHTML.trim()).to.be.equal('Marker C');
		});

		it('uses the compare function to sort layers', () => {
			const baseLayerOne = new TileLayer('', {customOption: 999}).addTo(map);
			const baseLayerTwo = new TileLayer('', {customOption: 998}).addTo(map);
			const markerA = new Marker([0, 0], {customOption: 102}).addTo(map);
			const markerB = new Marker([0, 1], {customOption: 100}).addTo(map);
			const markerC = new Marker([0, 2], {customOption: 101}).addTo(map);

			new LayersControl({
				'Base One': baseLayerOne,
				'Base Two': baseLayerTwo
			}, {
				'Marker A': markerA,
				'Marker B': markerB,
				'Marker C': markerC
			}, {
				sortLayers: true,
				sortFunction(a, b) { return a.options.customOption - b.options.customOption; }
			}).addTo(map).expand();

			const elems = map.getContainer().querySelectorAll('div.leaflet-control-layers label span span');
			expect(elems[0].innerHTML.trim()).to.be.equal('Base Two');
			expect(elems[1].innerHTML.trim()).to.be.equal('Base One');
			expect(elems[2].innerHTML.trim()).to.be.equal('Marker B');
			expect(elems[3].innerHTML.trim()).to.be.equal('Marker C');
			expect(elems[4].innerHTML.trim()).to.be.equal('Marker A');
		});
	});

	it('keeps focus on the input after a click', () => {
		const control = new LayersControl({'Layer 1': new TileLayer(''), 'Layer 2': new TileLayer('')}).addTo(map).expand();
		const input = control._baseLayersList.getElementsByTagName('input')[1];

		input.focus();
		UIEventSimulator.fire('click', input, {screenX: 100, screenY: 100});
		expect(document.activeElement).to.equal(input);
	});
});
