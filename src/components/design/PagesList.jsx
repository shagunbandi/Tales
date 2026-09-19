import { Fragment, memo } from "react";
import PagePreview from "./pageList/PagePreview.jsx";
import AddPageSection from "./pageList/AddPageSection.jsx";

const PagesList = ({ pages, actions, settings, isProcessing }) => (
  <div className="min-w-0 space-y-6" data-testid="pages-list">
    <div data-testid="add-page-start">
      <AddPageSection onAddPage={() => actions.addPage("start")} title="Add page at the beginning" />
    </div>

    {pages.length === 0 ? (
      <div className="py-12 text-center" data-testid="no-pages-message">
        <p className="text-gray-500 dark:text-gray-400">No pages yet. Add a page to get started!</p>
      </div>
    ) : (
      pages.map((page, pageIndex) => (
        <Fragment key={page.id}>
          <PagePreview
            page={page}
            pageIndex={pageIndex}
            prevPageId={pages[pageIndex - 1]?.id}
            nextPageId={pages[pageIndex + 1]?.id}
            actions={actions}
            settings={settings}
            isProcessing={isProcessing}
          />
          {pageIndex < pages.length - 1 && (
            <div data-testid={`add-page-after-${pageIndex}`}>
              <AddPageSection onAddPage={() => actions.addPage(page.id)} title="Add page after this one" />
            </div>
          )}
        </Fragment>
      ))
    )}

    {pages.length > 0 && (
      <div data-testid="add-page-end">
        <AddPageSection onAddPage={() => actions.addPage()} title="Add page at the end" />
      </div>
    )}
  </div>
);

export default memo(PagesList);
