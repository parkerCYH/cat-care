import { QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { act } from "react";
import { RouterProvider } from "react-router-dom";
import { queryClient } from "@/api/queryClient";
import { router } from "@/routes/router";
import { user } from "./api";

export async function openRoute(path: string, state?: unknown) {
    await act(() => router.navigate(path, { state }));
    render(
        <QueryClientProvider client={queryClient}>
            <RouterProvider router={router} />
        </QueryClientProvider>,
    );
    return { actor: userEvent.setup(), pathname: () => router.state.location.pathname };
}

export async function openPage(path: string, state?: unknown) {
    queryClient.setQueryData(["session"], user);
    return openRoute(path, state);
}
