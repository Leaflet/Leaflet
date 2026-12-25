import {CircleMarker, LeafletMap, Marker, FeatureGroup, LayerGroup, LatLngBounds, TileLayer, Util} from 'leaflet';
import {onTestFinished} from 'vitest';
import {createContainer, removeMapContainer} from '../SpecHelper.js';

describe('FeatureGroup', () => {
	describe('#_propagateEvent', () => {
		let marker;

		beforeEach(() => {
			marker = new Marker([0, 0]);
		});

		it('moves group overlays only with their source marker', () => {
			const container = createContainer();
			const map = new LeafletMap(container).setView([0, 0], 3);
			onTestFinished(() => removeMapContainer(map, container));
			const other = new CircleMarker([1, 1]);
			const group = new FeatureGroup([marker, other]).addTo(map);
			group.bindPopup('Popup').openPopup();
			group.bindTooltip('Tooltip').openTooltip();
			const moved = [];
			group.on('move', e => moved.push(e.propagatedFrom));

			marker.setLatLng([2, 2]);
			other.setLatLng([3, 3]);

			expect(moved).to.have.length(2);
			expect(moved[0]).to.equal(marker);
			expect(moved[1]).to.equal(other);
			expect(group.getPopup().getLatLng()).to.eql(marker.getLatLng());
			expect(group.getTooltip().getLatLng()).to.eql(marker.getLatLng());
		});

		describe('when a Marker is added to multiple FeatureGroups ', () => {
			it('e.propagatedFrom should be the Marker', () => {
				const fg1 = new FeatureGroup(),
				fg2 = new FeatureGroup();

				fg1.addLayer(marker);
				fg2.addLayer(marker);

				let wasClicked1,
				wasClicked2;

				fg2.on('click', (e) => {
					expect(e.propagatedFrom).to.equal(marker);
					expect(e.layer).to.equal(marker);
					expect(e.target).to.equal(fg2);
					wasClicked2 = true;
				});

				fg1.on('click', (e) => {
					expect(e.propagatedFrom).to.equal(marker);
					expect(e.target).to.equal(fg1);
					wasClicked1 = true;
				});

				marker.fire('click', {type: 'click'}, true);

				expect(wasClicked1).to.be.true;
				expect(wasClicked2).to.be.true;
			});
		});
	});

	describe('addLayer', () => {
		it('adds the layer', () => {
			const fg = new FeatureGroup(),
			marker = new Marker([0, 0]);

			expect(fg.hasLayer(marker)).to.be.false;

			fg.addLayer(marker);

			expect(fg.hasLayer(marker)).to.be.true;
		});

		it('supports non-evented layers', () => {
			const fg = new FeatureGroup(),
			g = new LayerGroup();

			expect(fg.hasLayer(g)).to.be.false;

			fg.addLayer(g);

			expect(fg.hasLayer(g)).to.be.true;
		});
	});

	describe('removeLayer', () => {
		it('removes the layer passed to it', () => {
			const fg = new FeatureGroup(),
			marker = new Marker([0, 0]);

			fg.addLayer(marker);
			expect(fg.hasLayer(marker)).to.be.true;

			fg.removeLayer(marker);
			expect(fg.hasLayer(marker)).to.be.false;
		});

		it('removes the layer passed to it by id', () => {
			const fg = new FeatureGroup(),
			marker = new Marker([0, 0]);

			fg.addLayer(marker);
			expect(fg.hasLayer(marker)).to.be.true;

			fg.removeLayer(Util.stamp(marker));
			expect(fg.hasLayer(marker)).to.be.false;
		});
	});

	describe('#getBounds', () => {
		it('includes the layers of nested layer groups', () => {
			const fg = new FeatureGroup([
				new Marker([0, 0]),
				new LayerGroup([new Marker([2, 3]), new LayerGroup([new Marker([-1, 5])])]),
				new FeatureGroup([new Marker([4, -2])])
			]);

			expect(fg.getBounds()).to.eql(new LatLngBounds([-1, -2], [4, 5]));
		});

		it('skips layers without a position', () => {
			const fg = new FeatureGroup([new Marker([1, 2]), new TileLayer(''), new LayerGroup()]);

			expect(fg.getBounds()).to.eql(new LatLngBounds([1, 2], [1, 2]));
		});
	});
});
