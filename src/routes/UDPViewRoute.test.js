import { MemoryRouter } from 'react-router-dom';

import {
  screen,
  waitFor,
  within,
} from '@folio/jest-config-stripes/testing-library/react';
import userEvent from '@folio/jest-config-stripes/testing-library/user-event';
import {
  CalloutContext,
  StripesContext,
  useOkapiKy,
  useStripes,
} from '@folio/stripes/core';

import routeProps from '../../test/fixtures/routeProps';
import udp from '../../test/fixtures/udp';
import renderWithIntl from '../../test/jest/helpers';
import {
  API_COUNTER_REPORTS_SORTED,
  API_CUSTOM_REPORTS,
  API_HARVESTER_IMPL,
  API_HARVESTER_JOBS,
  API_SETTINGS_ENTRIES,
  API_UDPS,
} from '../util/constants';
import UDPViewRoute from './UDPViewRoute';

const sendCallout = jest.fn();

const renderUDPViewRoute = (stripes, props = routeProps) => renderWithIntl(
  <StripesContext.Provider value={stripes}>
    <CalloutContext.Provider value={{ sendCallout }}>
      <MemoryRouter>
        <UDPViewRoute {...props} stripes={stripes} />
      </MemoryRouter>
    </CalloutContext.Provider>
  </StripesContext.Provider>
);

describe('UDPViewRoute', () => {
  let stripes;
  let ky;

  const mockGet = (promise) => {
    ky.get.mockReturnValue({
      json: jest.fn(() => promise),
    });
  };

  // the request to failingUrl fails with error, all others return the UDP
  const mockGetFailing = (failingUrl, error) => {
    ky.get.mockImplementation((url) => ({
      json: jest.fn(() => (url === failingUrl ? Promise.reject(error) : Promise.resolve(udp))),
    }));
  };

  const expectErrorCallout = (error) => waitFor(() => {
    expect(sendCallout).toHaveBeenCalledWith(expect.objectContaining({
      type: 'error',
      message: expect.stringContaining(error.message),
    }));
  });

  beforeEach(() => {
    jest.clearAllMocks();

    stripes = useStripes();

    ky = {
      get: jest.fn(),
      post: jest.fn(),
      put: jest.fn(),
      delete: jest.fn(),
    };

    useOkapiKy.mockReturnValue(ky);

    mockGet(Promise.resolve(udp));

    routeProps.history.push.mockClear();
  });

  describe('UDP is not available', () => {
    test('shows the loading pane while a request is pending', () => {
      mockGet(new Promise(() => {}));

      renderUDPViewRoute(stripes);

      expect(screen.getByRole('button', { name: /close/i })).toBeInTheDocument();
      expect(screen.queryByText('Actions')).not.toBeInTheDocument();
    });

    test('does not show UDP actions once the request has failed', async () => {
      const error = new Error('UDP not found');

      mockGetFailing(`${API_UDPS}/${udp.id}`, error);

      renderUDPViewRoute(stripes);

      await expectErrorCallout(error);

      expect(screen.queryByText('Actions')).not.toBeInTheDocument();
    });
  });

  describe('Loading related data fails', () => {
    test('shows an error when loading the counter reports fails', async () => {
      const error = new Error('Loading counter reports failed');

      mockGetFailing(`${API_COUNTER_REPORTS_SORTED}/${udp.id}`, error);

      renderUDPViewRoute(stripes);

      await expectErrorCallout(error);
    });

    test('shows an error when loading the custom reports fails', async () => {
      const error = new Error('Loading custom reports failed');

      mockGetFailing(API_CUSTOM_REPORTS, error);

      renderUDPViewRoute(stripes);

      await expectErrorCallout(error);
    });

    test('shows an error when loading the settings fails', async () => {
      const error = new Error('Loading settings failed');

      mockGetFailing(API_SETTINGS_ENTRIES, error);

      renderUDPViewRoute(stripes);

      await expectErrorCallout(error);
    });

    test.each([
      API_HARVESTER_IMPL,
      API_HARVESTER_JOBS,
    ])('does not show an error when loading %s fails', async (url) => {
      mockGetFailing(url, new Error('Loading harvester data failed'));

      renderUDPViewRoute(stripes);

      await screen.findByText('Actions');

      await waitFor(() => {
        expect(ky.get).toHaveBeenCalledWith(url, expect.anything());
      });

      expect(sendCallout).not.toHaveBeenCalled();
    });
  });

  describe('Reload statistics', () => {
    test('loads the custom reports once more after deleting a custom report', async () => {
      const customReport = {
        id: 'f2c8a2ed-1048-4beb-9ea3-d438f334cc44',
        year: 2020,
        note: 'foo',
        providerId: udp.id,
      };

      ky.get.mockImplementation((url) => ({
        json: jest.fn(() => Promise.resolve(
          url === API_CUSTOM_REPORTS ? { customReports: [customReport] } : udp
        )),
      }));
      ky.delete.mockResolvedValue(null);

      renderUDPViewRoute(stripes);

      const customReportsRequests = () => ky.get.mock.calls.filter(([url]) => url === API_CUSTOM_REPORTS);

      await userEvent.click(await screen.findByRole('button', { name: /report 2020 - foo/ }));
      await userEvent.click(screen.getByRole('button', { name: 'Icon Delete custom report' }));
      await userEvent.click(screen.getByRole('button', { name: 'Yes' }));

      expect(ky.delete).toHaveBeenCalledWith(`${API_CUSTOM_REPORTS}/${customReport.id}`, {});

      await waitFor(() => {
        expect(customReportsRequests()).toHaveLength(2);
      });

      expect(await screen.findByRole('button', { name: /report 2020 - foo/ })).toBeInTheDocument();
      expect(customReportsRequests()).toHaveLength(2);
    });
  });

  describe('Delete UDP', () => {
    test('deletes the UDP and navigates to the UDP list', async () => {
      ky.delete.mockResolvedValue(new Response(null, { status: 204 }));

      renderUDPViewRoute(stripes);

      await screen.findByText('Actions');

      await userEvent.click(screen.getByText('Actions'));
      await userEvent.click(screen.getByText('Delete'));

      const deleteModal = screen.getByRole('dialog', { name: /Do you really want to delete/ });

      await userEvent.click(
        within(deleteModal).getByRole('button', { name: 'Delete' })
      );

      expect(ky.delete).toHaveBeenCalledWith(`${API_UDPS}/${routeProps.match.params.id}`, expect.anything());
      expect(routeProps.history.push).toHaveBeenCalledWith('/eusage');
    });

    test('shows an error and stays on the view when deleting the UDP fails', async () => {
      const error = new Error('Delete failed');

      ky.delete.mockRejectedValue(error);

      renderUDPViewRoute(stripes);

      await userEvent.click(await screen.findByText('Actions'));
      await userEvent.click(screen.getByText('Delete'));

      const deleteModal = screen.getByRole('dialog', { name: /Do you really want to delete/ });

      await userEvent.click(
        within(deleteModal).getByRole('button', { name: 'Delete' })
      );

      await expectErrorCallout(error);

      expect(sendCallout).toHaveBeenCalledTimes(1);
      expect(routeProps.history.push).not.toHaveBeenCalled();
    });
  });
});
