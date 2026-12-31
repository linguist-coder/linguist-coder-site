#target indesign

try {
    var docs = app.documents;
    for (var i = docs.length - 1; i >= 0; i--) {
        var doc = docs[i];
        if (doc.saved) {
            doc.close(SaveOptions.yes);
        } else {
            // Skip (do not close unsaved documents)
        }
    }
} catch (e) {
    alert(e);
}

var flag = confirm("Do you want to close all open Books as well?");

if (flag == true) {
    while (app.books.length > 0) {
        app.activeBook.close(SaveOptions.yes);
    }
}
